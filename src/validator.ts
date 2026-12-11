import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { HarborCheckResult } from './types.js';

interface HarborRunOutcome {
  exitCode: number | null;
  log: string;
}

function runHarborAgent(
  taskDir: string,
  agent: 'nop' | 'oracle',
  outDir: string
): Promise<HarborRunOutcome> {
  return new Promise(async (resolve, reject) => {
    try {
      await fs.mkdir(outDir, { recursive: true });
    } catch (err) {
      reject(err);
      return;
    }

    const child = spawn(
      'harbor',
      ['run', '-p', taskDir, '-a', agent, '-k', '1', '-o', outDir, '--no-delete', '-y'],
      {
        shell: false,
        windowsHide: true
      }
    );

    let output = '';

    child.stdout.on('data', (chunk: Buffer | string) => {
      const text = chunk.toString();
      output += text;
      process.stdout.write(text);
    });

    child.stderr.on('data', (chunk: Buffer | string) => {
      const text = chunk.toString();
      output += text;
      process.stderr.write(text);
    });

    child.on('error', (err) => {
      reject(err);
    });

    child.on('close', (code) => {
      resolve({
        exitCode: code,
        log: output.trim()
      });
    });
  });
}

async function findResultJsonFiles(dir: string, depth = 0, maxDepth = 4): Promise<string[]> {
  if (depth > maxDepth) return [];
  const found: string[] = [];

  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return found;
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isFile() && entry.name === 'result.json') {
      found.push(fullPath);
    } else if (entry.isDirectory()) {
      const nested = await findResultJsonFiles(fullPath, depth + 1, maxDepth);
      found.push(...nested);
    }
  }

  return found;
}

function extractReward(parsed: any): number | null {
  if (!parsed || typeof parsed !== 'object') return null;

  if (typeof parsed.reward === 'number' && Number.isFinite(parsed.reward)) {
    return parsed.reward;
  }

  if (parsed.evals && typeof parsed.evals === 'object' && !Array.isArray(parsed.evals)) {
    for (const evalEntry of Object.values(parsed.evals) as any[]) {
      const mean = evalEntry?.metrics?.[0]?.mean;
      if (typeof mean === 'number' && Number.isFinite(mean)) {
        return mean;
      }
      const rewardBuckets = evalEntry?.reward_stats?.reward;
      if (rewardBuckets && typeof rewardBuckets === 'object') {
        for (const [k, trials] of Object.entries(rewardBuckets)) {
          if (Array.isArray(trials) && trials.length > 0) {
            const num = Number(k);
            if (Number.isFinite(num)) return num;
          }
        }
      }
    }
  }

  if (parsed.metrics && typeof parsed.metrics === 'object') {
    if (typeof parsed.metrics.reward === 'number' && Number.isFinite(parsed.metrics.reward)) {
      return parsed.metrics.reward;
    }
  }

  return null;
}

async function readLatestRewardFromOutDir(outDir: string): Promise<number | null> {
  const files = await findResultJsonFiles(outDir);
  if (files.length === 0) return null;

  const withStats = await Promise.all(
    files.map(async (filePath) => {
      try {
        const stat = await fs.stat(filePath);
        return { filePath, mtimeMs: stat.mtimeMs };
      } catch {
        return null;
      }
    })
  );

  const sorted = withStats
    .filter((item): item is { filePath: string; mtimeMs: number } => item !== null)
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  for (const item of sorted) {
    try {
      const raw = await fs.readFile(item.filePath, 'utf-8');
      const parsed = JSON.parse(raw);
      const reward = extractReward(parsed);
      if (reward !== null) {
        return reward;
      }
    } catch {
      // Try older result.json if one is malformed
    }
  }

  return null;
}

function evaluateRewardPass(
  agent: 'nop' | 'oracle',
  exitCode: number | null,
  reward: number | null
): boolean {
  if (exitCode !== 0 || reward === null) {
    return false;
  }

  if (agent === 'nop') {
    return reward === 0;
  }

  return reward >= 1;
}

export async function validateHarborTask(
  taskId: string,
  taskDir: string,
  evidenceDir: string
): Promise<HarborCheckResult> {
  const taskEvidenceDir = path.join(evidenceDir, taskId);
  const nopOut = path.join(taskEvidenceDir, 'nop');
  const oracleOut = path.join(taskEvidenceDir, 'oracle');

  await fs.mkdir(taskEvidenceDir, { recursive: true });

  let nopOutcome: HarborRunOutcome;
  try {
    nopOutcome = await runHarborAgent(taskDir, 'nop', nopOut);
  } catch (err: any) {
    nopOutcome = {
      exitCode: 1,
      log: `Spawn error: ${err?.message ?? String(err)}`
    };
  }

  const nopReward = await readLatestRewardFromOutDir(nopOut);
  const nopPassed = evaluateRewardPass('nop', nopOutcome.exitCode, nopReward);

  let oracleOutcome: HarborRunOutcome;
  try {
    oracleOutcome = await runHarborAgent(taskDir, 'oracle', oracleOut);
  } catch (err: any) {
    oracleOutcome = {
      exitCode: 1,
      log: `Spawn error: ${err?.message ?? String(err)}`
    };
  }

  const oracleReward = await readLatestRewardFromOutDir(oracleOut);
  const oraclePassed = evaluateRewardPass('oracle', oracleOutcome.exitCode, oracleReward);

  const nopSummary = `[exitCode=${nopOutcome.exitCode ?? 'null'}, reward=${nopReward ?? 'null'}]\n${nopOutcome.log}`;
  const oracleSummary = `[exitCode=${oracleOutcome.exitCode ?? 'null'}, reward=${oracleReward ?? 'null'}]\n${oracleOutcome.log}`;

  await fs.writeFile(path.join(taskEvidenceDir, 'nop.log'), nopSummary, 'utf-8');
  await fs.writeFile(path.join(taskEvidenceDir, 'oracle.log'), oracleSummary, 'utf-8');

  return {
    taskId,
    nopPassed,
    oraclePassed,
    nopLog: nopSummary.slice(-2000),
    oracleLog: oracleSummary.slice(-2000)
  };
}
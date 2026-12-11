import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { scanTargetRepo } from './scanner.js';
import { generateZodHarborTask, ZOD_FIVE_VARIATIONS } from './generator.js';
import { writeHarborTaskPackage } from './packager.js';
import { validateHarborTask } from './validator.js';

const REPO_URL = 'https://github.com/colinhacks/zod.git';
const TASKS_OUT = path.resolve('harbor-tasks');
const EVIDENCE_OUT = path.resolve('validation-evidence');

async function main() {
  const mode = process.argv[2] ?? 'generate';
  const zodLocalDir = path.resolve(process.argv[3] ?? '../zod');
  const baseCommit = process.argv[4] ?? '';

  if (!/^[0-9a-f]{40}$/i.test(baseCommit)) {
    throw new Error(
      'Pass a valid 40-character base_commit hash: npm run generate -- /path/to/zod <40-char-sha>'
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing GEMINI_API_KEY in .env');
  }
  const ai = new GoogleGenAI({ apiKey });

  if (mode === 'generate' || mode === 'all') {
    const files = await scanTargetRepo(zodLocalDir);
    const repoContext = Object.entries(files)
      .slice(0, 12)
      .map(([p, c]) => `=== ${p} ===\n${c.slice(0, 2500)}`)
      .join('\n\n');

    const forceRegenerate = process.argv.includes('--force');
    if (forceRegenerate) {
      await fs.rm(TASKS_OUT, { recursive: true, force: true });
    }
    await fs.mkdir(TASKS_OUT, { recursive: true });

    for (let i = 0; i < ZOD_FIVE_VARIATIONS.length; i++) {
      const spec = ZOD_FIVE_VARIATIONS[i];
      const expectedTaskId = `task_${String(i + 1).padStart(3, '0')}_${spec.category}`;
      const expectedTaskDir = path.join(TASKS_OUT, expectedTaskId);

      try {
        await fs.access(path.join(expectedTaskDir, 'task.toml'));
        console.log(`[${i + 1}/5] Skipping ${expectedTaskId} (already packaged)`);
        continue;
      } catch {
        // Not generated yet; proceed
      }

      console.log(`[${i + 1}/5] Generating ${spec.category} (seed=${spec.seed})...`);
      const pkg = await generateZodHarborTask(ai, repoContext, spec, i, REPO_URL, baseCommit);
      const taskDir = await writeHarborTaskPackage(TASKS_OUT, pkg);
      console.log(`  Packaged -> ${taskDir}`);

      if (i < ZOD_FIVE_VARIATIONS.length - 1) {
        await new Promise((r) => setTimeout(r, 2500));
      }
    }
  }

  if (mode === 'validate' || mode === 'all') {
    const entries = await fs.readdir(TASKS_OUT, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const taskDir = path.join(TASKS_OUT, entry.name);
      console.log(`Running Harbor nop & oracle checks on ${entry.name}...`);
      const res = await validateHarborTask(entry.name, taskDir, EVIDENCE_OUT);
      console.log(`  nop=${res.nopPassed}, oracle=${res.oraclePassed}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
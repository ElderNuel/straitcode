import { GoogleGenAI, Type } from '@google/genai';
import { HarborTaskPackage, ZodFeatureVariation } from './types.js';

export const ZOD_FIVE_VARIATIONS: ZodFeatureVariation[] = [
  {
    seed: 1001,
    category: 'schema-transformation',
    focusFeature:
      'Add a clean helper/method on schema builders to transform/normalize string fields before validation without altering existing parse semantics.'
  },
  {
    seed: 1002,
    category: 'custom-validation-refinement',
    focusFeature:
      'Add a feature supporting bounded-length/range check helpers with structured custom issue codes.'
  },
  {
    seed: 1003,
    category: 'error-formatting-metadata',
    focusFeature:
      'Add a deterministic path-keyed issue summary helper on ZodError/validation results while keeping existing error methods intact.'
  },
  {
    seed: 1004,
    category: 'union-record-composition',
    focusFeature:
      'Add a helper to safely pick/omit keys on object schemas while preserving strict/passthrough behavior.'
  },
  {
    seed: 1005,
    category: 'serialization-parsing-options',
    focusFeature:
      'Add a safe JSON-string pre-parse helper for schemas that returns structured parse outcomes without throwing on malformed JSON.'
  }
];

function buildDockerfile(repoUrl: string, baseCommit: string): string {
  return `FROM node:22-bookworm

ENV npm_config_manage_package_manager_versions="false"
ENV PNPM_MANAGE_PACKAGE_MANAGER_VERSIONS="false"

RUN apt-get update && apt-get install -y --no-install-recommends \\
    git ca-certificates bash \\
  && rm -rf /var/lib/apt/lists/*

RUN npm install -g pnpm@latest

WORKDIR /workspace/repo

RUN git clone ${repoUrl} . && git checkout ${baseCommit}

RUN node -e "const fs=require('fs'); const p=JSON.parse(fs.readFileSync('package.json','utf8')); delete p.packageManager; fs.writeFileSync('package.json', JSON.stringify(p,null,2));"

RUN rm -f pnpm-lock.yaml pnpm-workspace.yaml \\
  && pnpm config set fetch-retries 5 \\
  && pnpm config set fetch-retry-mintimeout 20000 \\
  && pnpm config set fetch-retry-maxtimeout 120000 \\
  && pnpm install --ignore-scripts --no-frozen-lockfile

RUN npm install -g bun && printf '#!/usr/bin/env bash\\nif [ "$1" = "run" ]; then shift; exec pnpm "$@"; elif [ "$1" = "exec" ]; then shift; [ "$1" = "--node" ] && shift; exec "$@"; else exec bun "$@"; fi\\n' > /usr/local/bin/nub && chmod +x /usr/local/bin/nub

RUN pnpm build
`;
}

function buildTaskToml(taskId: string, title: string, repoUrl: string, baseCommit: string): string {
  return `version = "1.0"

[metadata]
id = "${taskId}"
title = "${title.replace(/"/g, '\\"')}"
benchmark = "innodata-ai-hackathon-coding-task-factory"
harbor_version = "0.25.x"

[repository]
url = "${repoUrl}"
base_commit = "${baseCommit}"
language = "typescript"
test_runner = "vitest"

[verifier]
timeout_sec = 300.0

[agent]
timeout_sec = 300.0

[environment]
build_timeout_sec = 600.0
cpus = 2
memory_mb = 4096
`;
}

async function callGeminiWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  maxRetries = 4
) {
  const modelsToTry = [params.model, 'gemini-3.5-flash-lite', 'gemini-3.8-flash'].filter(
    Boolean
  ) as string[];
  let lastError: unknown;

  for (const modelName of modelsToTry) {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await ai.models.generateContent({
          ...params,
          model: modelName
        });
      } catch (err: any) {
        lastError = err;
        const status = err?.status ?? err?.error?.code;
        const isTransient = status === 503 || status === 429 || status === 500;
        if (!isTransient || attempt === maxRetries) {
          break;
        }
        const delayMs = 1500 * Math.pow(2, attempt - 1);
        console.warn(`  Transient error (${status}) on ${modelName}, retrying in ${delayMs}ms...`);
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }

  throw lastError;
}

export async function generateZodHarborTask(
  ai: GoogleGenAI,
  repoContext: string,
  variation: ZodFeatureVariation,
  index: number,
  repoUrl: string,
  baseCommit: string
): Promise<HarborTaskPackage> {
  const taskId = `task_${String(index + 1).padStart(3, '0')}_${variation.category}`;
  const verificationTestRelPath = `tests/${taskId}.feature.test.ts`;

  const prompt = `
You are creating a Track 1 (Coding Task Factory) benchmark task for Harbor v0.25.x on colinhacks/zod at commit ${baseCommit}.
Rules:
- Create a NEW FEATURE or behavioral enhancement (NOT a bug fix).
- Must start cleanly from ${baseCommit} where existing tests pass.
- Do not require external network access or secrets in tests.
- Do NOT modify cloned repository files directly; output changes only as a unified git diff in solutionPatchDiff.
- ONLY reference or modify file paths that exist in the repository layout (such as packages/zod/src/v3/types.ts). Never invent paths like packages/zod/src/types/*.
- Variation seed: ${variation.seed}
- Category: ${variation.category}
- Feature focus: ${variation.focusFeature}

Provide:
1. title: concise feature title
2. instructionMd: clear markdown specification for the AI solver (only visible file to solver)
3. solutionPatchDiff: valid unified git diff (\`git diff\` style) applying the feature cleanly to the repo
4. verificationTestCode: valid Vitest test file testing the new feature thoroughly
5. failToPass: array of test names/descriptions expected to fail on baseline and pass with solutionPatchDiff
6. passToPass: array of existing test suite names/files expected to keep passing

REPOSITORY CONTEXT SNIPPETS:
${repoContext.slice(0, 24000)}
`;

  const res = await callGeminiWithRetry(ai, {
    model: 'gemini-3.8-flash',
    contents: prompt,
    config: {
      temperature: 0.25,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          instructionMd: { type: Type.STRING },
          solutionPatchDiff: { type: Type.STRING },
          verificationTestCode: { type: Type.STRING },
          failToPass: { type: Type.ARRAY, items: { type: Type.STRING } },
          passToPass: { type: Type.ARRAY, items: { type: Type.STRING } }
        },
        required: [
          'title',
          'instructionMd',
          'solutionPatchDiff',
          'verificationTestCode',
          'failToPass',
          'passToPass'
        ]
      }
    }
  });

  const data = JSON.parse(res.text ?? '{}');

  return {
    taskId,
    title: data.title,
    seed: variation.seed,
    category: variation.category,
    repoUrl,
    baseCommit,
    instructionMd: data.instructionMd,
    solutionPatchDiff: data.solutionPatchDiff,
    verificationTestRelPath,
    verificationTestCode: data.verificationTestCode,
    failToPass: data.failToPass ?? [],
    passToPass: data.passToPass ?? [],
    dockerfileContent: buildDockerfile(repoUrl, baseCommit),
    taskTomlContent: buildTaskToml(taskId, data.title, repoUrl, baseCommit)
  };
}
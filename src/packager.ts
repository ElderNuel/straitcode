import fs from 'node:fs/promises';
import path from 'node:path';
import { HarborTaskPackage } from './types.js';

export async function writeHarborTaskPackage(
  outputRoot: string,
  pkg: HarborTaskPackage
): Promise<string> {
  const taskDir = path.join(outputRoot, pkg.taskId);

  await fs.mkdir(path.join(taskDir, 'solution'), { recursive: true });
  await fs.mkdir(path.join(taskDir, 'tests'), { recursive: true });
  await fs.mkdir(path.join(taskDir, 'environment'), { recursive: true });

  await fs.writeFile(path.join(taskDir, 'task.toml'), pkg.taskTomlContent, 'utf-8');
  await fs.writeFile(path.join(taskDir, 'instruction.md'), pkg.instructionMd, 'utf-8');
  await fs.writeFile(
    path.join(taskDir, 'environment', 'Dockerfile'),
    pkg.dockerfileContent,
    'utf-8'
  );

  // Reference patch + runner script inside solution/
  await fs.writeFile(path.join(taskDir, 'solution', 'changes.patch'), pkg.solutionPatchDiff, 'utf-8');
  const solveSh = `#!/usr/bin/env bash
set -euo pipefail
cd /workspace/repo
git apply /solution/changes.patch
pnpm build
`;
  await fs.writeFile(path.join(taskDir, 'solution', 'solve.sh'), solveSh, { mode: 0o755 });

  // Feature test + SWE-bench style manifests + test runner inside tests/
  const testFileName = path.basename(pkg.verificationTestRelPath);
  await fs.writeFile(path.join(taskDir, 'tests', testFileName), pkg.verificationTestCode, 'utf-8');
  await fs.writeFile(
    path.join(taskDir, 'tests', 'fail_to_pass.json'),
    JSON.stringify(pkg.failToPass, null, 2),
    'utf-8'
  );
  await fs.writeFile(
    path.join(taskDir, 'tests', 'pass_to_pass.json'),
    JSON.stringify(pkg.passToPass, null, 2),
    'utf-8'
  );

  const testSh = `#!/usr/bin/env bash
set -u
mkdir -p /logs/verifier
cd /workspace/repo
mkdir -p ./tests

cp /tests/${testFileName} ./${pkg.verificationTestRelPath}
sed -i 's|../../../zod/packages/zod/src/index.js|../packages/zod/src/index.js|' ./${pkg.verificationTestRelPath}
sed -i 's|../src/index.js|../packages/zod/src/index.js|' ./${pkg.verificationTestRelPath}

if npx vitest run ${pkg.verificationTestRelPath} && npx vitest run; then
  echo "1" > /logs/verifier/reward.txt
  exit 0
else
  echo "0" > /logs/verifier/reward.txt
  exit 1
fi
`;
  await fs.writeFile(path.join(taskDir, 'tests', 'test.sh'), testSh, { mode: 0o755 });

  return taskDir;
}
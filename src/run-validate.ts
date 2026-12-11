import path from 'node:path';
import { validateHarborTask } from './validator.js';

async function main() {
  const rootDir = process.cwd();
  const taskId = 'task_001_schema-transformation';
  const taskDir = path.join(rootDir, 'harbor-tasks', taskId);
  const evidenceDir = path.join(rootDir, 'validation-evidence');

  const result = await validateHarborTask(taskId, taskDir, evidenceDir);
  console.log(JSON.stringify(result, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
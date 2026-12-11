import fs from 'node:fs/promises';
import path from 'node:path';

export async function scanTargetRepo(repoDir: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};

  async function walk(currentDir: string) {
    const entries = await fs.readdir(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name.startsWith('.')) continue;
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        await walk(fullPath);
      } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
        const relPath = path.relative(repoDir, fullPath).replace(/\\/g, '/');
        files[relPath] = await fs.readFile(fullPath, 'utf-8');
      }
    }
  }

  await walk(repoDir);
  return files;
}
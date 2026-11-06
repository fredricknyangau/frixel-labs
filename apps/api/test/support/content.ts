import { cp, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const FIXTURE_DIR = path.resolve(import.meta.dirname, '../fixtures/content');

/** Copies the fixture content to a temp dir so a test can edit it freely. */
export async function copyFixture(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'frixel-content-'));
  await cp(FIXTURE_DIR, dir, { recursive: true });
  return dir;
}

export async function editFile(root: string, relative: string, edit: (text: string) => string): Promise<void> {
  const file = path.join(root, relative);
  await writeFile(file, edit(await readFile(file, 'utf8')));
}

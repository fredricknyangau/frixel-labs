import { execFileSync } from 'node:child_process';
import { assertIsTestDatabase, TEST_DATABASE_URL } from './support/test-env.js';

/**
 * Runs once before the e2e suite: apply every migration to the TEST database
 * with `prisma migrate deploy` (the same command production uses).
 */
export default function setup(): void {
  assertIsTestDatabase(TEST_DATABASE_URL);
  execFileSync('npx', ['--no-install', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'pipe',
  });
}

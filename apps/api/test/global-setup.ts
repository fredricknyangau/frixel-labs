import { execFileSync } from 'node:child_process';
import pg from 'pg';
import { assertIsTestDatabase, TEST_DATABASE_URL, testWorkerCount, workerDatabaseUrl } from './support/test-env.js';

const dbName = (url: string) => new URL(url).pathname.replace(/^\//, '');

async function withAdmin<T>(fn: (c: pg.Client) => Promise<T>): Promise<T> {
  const admin = new URL(TEST_DATABASE_URL);
  admin.pathname = '/postgres';
  const client = new pg.Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}

/** Database names come from workerDatabaseUrl (a fixed pattern ending in `_test`), never from user input. */
const workerDatabases = () => Array.from({ length: testWorkerCount() }, (_, i) => dbName(workerDatabaseUrl(i + 1)));

/**
 * Runs once before the e2e suite:
 *  1. apply every migration to the base TEST database with `prisma migrate deploy` (as production does);
 *  2. copy it once per worker (CREATE DATABASE ... TEMPLATE), so files can run in parallel, each worker
 *     against its own database (see support/worker-env.ts).
 */
export default async function setup(): Promise<() => Promise<void>> {
  assertIsTestDatabase(TEST_DATABASE_URL);
  execFileSync('npx', ['--no-install', 'prisma', 'migrate', 'deploy'], {
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'pipe',
  });
  const base = dbName(TEST_DATABASE_URL);
  await withAdmin(async (c) => {
    for (const name of workerDatabases()) {
      assertIsTestDatabase(`postgresql://x/${name}`);
      await c.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`); // leftover from a killed run
      await c.query(`CREATE DATABASE ${name} TEMPLATE ${base}`);
    }
  });
  return teardown;
}

async function teardown(): Promise<void> {
  await withAdmin(async (c) => {
    for (const name of workerDatabases()) await c.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  });
}

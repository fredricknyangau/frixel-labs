import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TEST_DATABASE_URL } from '../support/test-env.js';

/**
 * Proves two things about the migration history (ADR-0012):
 *  1. `prisma migrate deploy` applies cleanly to a brand-new EMPTY database.
 *  2. `prisma migrate diff` finds NO drift between the migrated database and
 *     schema.prisma. That means the (hand-edited) migrations and the Prisma
 *     schema describe the same database.
 *
 * It uses a throw-away database created for this test only.
 */
describe('migrations', () => {
  const scratchName = `frixel_migrate_check_${randomBytes(6).toString('hex')}_test`;
  const admin = new URL(TEST_DATABASE_URL);
  const scratchUrl = new URL(TEST_DATABASE_URL);
  scratchUrl.pathname = `/${scratchName}`;
  let client: pg.Client;

  const prisma = (...args: string[]) =>
    execFileSync('npx', ['--no-install', 'prisma', ...args], {
      env: { ...process.env, DATABASE_URL: scratchUrl.toString() },
      encoding: 'utf8',
      stdio: 'pipe',
    });

  beforeAll(async () => {
    admin.pathname = '/postgres';
    client = new pg.Client({ connectionString: admin.toString() });
    await client.connect();
    // Identifier is generated above from hex characters only; it cannot carry user input.
    await client.query(`CREATE DATABASE ${scratchName}`);
  });

  afterAll(async () => {
    await client.query(`DROP DATABASE IF EXISTS ${scratchName} WITH (FORCE)`);
    await client.end();
  });

  it('applies to an empty database with migrate deploy', () => {
    const out = prisma('migrate', 'deploy');
    expect(out).toMatch(/successfully applied|No pending migrations/);
  }, 120_000);

  it('shows no drift between migrations and schema.prisma', () => {
    // exits non-zero (and throws) if a difference exists
    const out = prisma('migrate', 'diff', '--from-config-datasource', '--to-schema', 'prisma/schema', '--exit-code');
    expect(out).toMatch(/No difference detected/);
  }, 120_000);
});

import { availableParallelism } from 'node:os';

/**
 * Test database URL. The default points at the `frixel_academy_test` database
 * created by docker-compose (throwaway local credentials, not secrets).
 *
 * SAFETY: the e2e suite TRUNCATEs tables. Refuse to run against any database
 * whose name does not end in `_test`, so a wrong env var can never wipe real data.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgresql://frixel:frixel_dev_only@127.0.0.1:5433/frixel_academy_test';

export function assertIsTestDatabase(url: string): void {
  const name = new URL(url).pathname.replace(/^\//, '');
  if (!name.endsWith('_test')) {
    throw new Error(`Refusing to run e2e tests: database "${name}" does not end with "_test"`);
  }
}

/**
 * Name of worker N's private copy of the migrated test database. It still ends in `_test`, so
 * assertIsTestDatabase applies to it. global-setup creates these with CREATE DATABASE ... TEMPLATE.
 */
export function workerDatabaseUrl(workerId: number, baseUrl: string = TEST_DATABASE_URL): string {
  const url = new URL(baseUrl);
  const base = url.pathname.replace(/^\//, '').replace(/_test$/, '');
  url.pathname = `/${base}_w${workerId}_test`;
  return url.toString();
}

/** Number of parallel workers: FRIXEL_TEST_WORKERS, else CPUs - 1 capped at 4 (minimum 1). */
export function testWorkerCount(): number {
  const fromEnv = Number(process.env.FRIXEL_TEST_WORKERS);
  if (Number.isInteger(fromEnv) && fromEnv >= 1) return fromEnv;
  return Math.max(1, Math.min(4, availableParallelism() - 1));
}

export const TEST_ENV = {
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
  DATABASE_URL: TEST_DATABASE_URL,
  ALLOWED_ORIGINS: 'http://localhost:3000,http://academy.localhost:3000',
  TRUST_PROXY_HOPS: '0',
  AUTH_THROTTLE_LIMIT: '1000',
  // Throwaway test key (32 bytes of 0x07). Not a secret.
  MFA_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
} as const;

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

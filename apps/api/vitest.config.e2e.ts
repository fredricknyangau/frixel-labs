import { defineConfig } from 'vitest/config';
import { TEST_ENV } from './test/support/test-env.js';

// End-to-end tests run against a REAL PostgreSQL test database (never mocks).
// - globalSetup applies migrations once (`prisma migrate deploy`).
// - Files run sequentially in one worker because they share one database and
//   TRUNCATE between tests.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Environment for the app under test (validated by Zod like production).
    env: { ...TEST_ENV },
    include: ['test/e2e/**/*.e2e-spec.ts'],
    globalSetup: ['test/global-setup.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});

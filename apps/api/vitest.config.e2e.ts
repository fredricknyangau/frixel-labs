import { defineConfig } from 'vitest/config';
import { TEST_ENV, testWorkerCount } from './test/support/test-env.js';

// Pinned in the environment so global-setup (this process) and the workers agree on the count.
const workers = testWorkerCount();
process.env.FRIXEL_TEST_WORKERS = String(workers);

// End-to-end tests run against a REAL PostgreSQL test database (never mocks).
// - globalSetup applies migrations once (`prisma migrate deploy`).
// - globalSetup then copies it once per worker (frixel_academy_w<N>_test); each worker's setup file points
//   DATABASE_URL at its own copy, so files run in parallel without sharing rows.
// - Workers: FRIXEL_TEST_WORKERS, else CPUs - 1 capped at 4.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Environment for the app under test (validated by Zod like production).
    env: { ...TEST_ENV },
    include: ['test/e2e/**/*.e2e-spec.ts'],
    globalSetup: ['test/global-setup.ts'],
    setupFiles: ['test/support/worker-env.ts'],
    fileParallelism: true,
    maxWorkers: workers,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});

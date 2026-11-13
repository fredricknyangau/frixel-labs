import { assertIsTestDatabase, workerDatabaseUrl } from './test-env.js';

/**
 * Runs in every vitest worker before its test file (setupFiles). Points the app under test at this
 * worker's private database, so files running in parallel never share rows.
 */
const url = workerDatabaseUrl(Number(process.env.VITEST_POOL_ID ?? '1'));
assertIsTestDatabase(url);
process.env.DATABASE_URL = url;

# API e2e test speed

Measured 2026-11-13 on Fred's laptop (4 CPUs, 11 GB RAM, local Docker Postgres 16 on port 5433).

## Before (T1 baseline)

`vitest run --config ./vitest.config.e2e.ts`, sequential (`fileParallelism: false`):

| | |
|---|---|
| Test files | 28 |
| Tests | **330** (the brief said ~312) |
| Wall clock | **4,579 s (76 min)** |
| Median test | ~11 s; fastest ~9 s; slowest 28.7 s |

Every test, including trivial ones, costs at least 9 s. That floor is the signature of a fixed per-test cost.

### Slowest 10 files

| File | Time | Tests |
|---|---|---|
| admin-academy-catalogue | 392 s | 19 |
| academy-v3 | 335 s | 18 |
| admin-foundation | 272 s | 23 |
| admin-academy-community | 271 s | 19 |
| admin-people | 267 s | 21 |
| academy-learner | 260 s | 23 |
| identity | 246 s | 23 |
| admin-staff-enrolment-code | 222 s | 10 |
| study-constraints | 221 s | 18 |
| admin-onboarding | 219 s | 19 |

### Slowest 20 tests

All between 23.6 s and 28.7 s. They sit in admin-academy-insights, admin-staff-enrolment-code, admin-enrolment-token, admin-academy-catalogue (nine of them), academy-v3 and capstone. They are the tests whose setup creates several staff users, on top of the fixed floor.

## Profile: where the time goes

Measured directly against the test database:

| Suspect | Measured | Verdict |
|---|---|---|
| `resetDatabase()` (TRUNCATE of 57 tables, run in `beforeEach`) | **20–24 s per call** | **The bottleneck.** |
| A single `TRUNCATE` of one table | 0.9–4.5 s | Cost is per table: each TRUNCATE creates new relation files and fsyncs. fsync on this disk is very slow. |
| `DELETE FROM` all 57 tables when empty | 108 ms | No WAL, no commit fsync. |
| argon2id hash at production cost (19 MiB, t=2) | 39–93 ms | **Not** a bottleneck. Hashing stays at production cost; item 2 of T2 is not needed. |
| `select 1` round trip | 1–3 ms | Fine. |
| App boot per file | 28 files; vitest "import" total 48 s | Minor (~2 s a file). |
| Migration check | one file, 2 tests | Minor; kept as is. |

The schema has no sequences or identity columns, so `RESTART IDENTITY` does nothing.

## Targets

- Laptop: under 15 minutes. GitHub: under 10 minutes.

## After (T2), laptop

Each step re-ran the full suite; the test count never changed.

| Step | Wall clock | Tests |
|---|---|---|
| Baseline | 4,579 s (76 min) | 330 |
| 1. `resetDatabase()` deletes only non-empty tables instead of TRUNCATE of all 57 | 510 s (8.5 min) | 330 |
| 2. One database per worker, `fileParallelism` on, 3 workers (4 CPUs - 1) | **201 s (3.4 min)** | 330 |

### What changed and why

1. **`resetDatabase()`** (`test/support/app.ts`). One read-only probe finds the tables that hold rows, and only those are
   `DELETE`d, in one transaction. `SET LOCAL session_replication_role = replica` skips the FK and immutability triggers, so
   delete order does not matter and append-only tables clear exactly as TRUNCATE did. It is test-helper code, runs only against a
   `_test` database (`assertIsTestDatabase`), and is transaction-local. The same rows are removed as before (`study_methods` is
   still kept), and the schemas have no sequences, so nothing else resets.
2. **One database per worker.** `global-setup.ts` migrates `frixel_academy_test` once, then runs
   `CREATE DATABASE frixel_academy_w<N>_test TEMPLATE frixel_academy_test` per worker and drops them at teardown. A setup file
   (`test/support/worker-env.ts`) points `DATABASE_URL` at the worker's copy by `VITEST_POOL_ID`. Names end in `_test`, so
   `assertIsTestDatabase` still applies. Workers: `FRIXEL_TEST_WORKERS`, else CPUs - 1 capped at 4.
   `migrations` creates its own scratch database and `auth-throttle` sets its env per file, so both run safely in the pool.

### Not done, on purpose

- **Cheaper password hashing (T2 item 2).** Measured at about 45 ms per hash, it is not a bottleneck, so production
  hashing and config validation are untouched.
- **Cheaper fixtures (T2 item 3).** Not needed to meet the targets; the suite stays independent per test.
- The migration check stays in the suite, unchanged.

## After (T3), GitHub Actions

`ci.yml`, run 43447417295 on PR #23 (ubuntu-latest, 2 vCPUs, `FRIXEL_TEST_WORKERS=2`, 3 shards):

| Job | Wall clock |
|---|---|
| detect | 6 s |
| api-static (typecheck, lint, 194 unit tests) | 54 s |
| api-e2e, each of 3 shards (330 tests in total) | 1 min 40 s |
| admin-static | 1 min 21 s |
| web-static | 1 min 14 s |
| admin-e2e (58 Playwright tests) | 6 min 40 s |
| **Whole run (longest job)** | **about 7 min** (target: under 10) |

The API e2e suite is 4,579 s on the laptop before, about 3 min 20 s on the laptop after, and 1 min 40 s per shard on GitHub.

### Minutes (the repository is private)

GitHub bills each job rounded up to the minute: detect 1, api-static 1, api-e2e 3 x 2, admin-static 2, web-static 2, admin-e2e 7, ci-ok 1, about **20 billed minutes per full run**. The free plan's 2,000 minutes a month therefore covers about **100 full runs**. Docs-only pull requests bill about 2 minutes (detect and ci-ok). A new push to a pull request cancels the older run, which also saves minutes.

### Admin e2e: six known product failures

`admin-e2e` runs 58 tests; 52 pass. The other 6 fail on defects that already exist on `main` and are recorded as P1 to P5 in `docs/04-product/admin/academy/RUNLOG.md` (duplicate "Audit log" link, `label-content-name-mismatch` on table buttons, unfocusable scroll regions, 404 console noise from the shell's hard-coded links). PR #22 (`fix/admin-defects`) changes exactly those files. They are product code, outside this PR, so they are not skipped or weakened here. Until #22 is merged, `admin-e2e` and therefore `ci-ok` stay red.

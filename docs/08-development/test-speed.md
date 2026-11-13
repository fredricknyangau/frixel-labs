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

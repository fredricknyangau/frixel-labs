# RUNLOG: CI and test speed

Branch `chore/ci-and-test-speed`. Contract: `build-prompt.md`.

## 2026-11-13: start
- Step 0 checks passed (user.email set, commit-msg hook present, empty attribution, DB up). PR #21 merged; branched from main.
- Repo is **private**: report CI minutes per run and the 2,000 min/month budget in the PR.

## 2026-11-13: T1 to T4 done, PR #23
- Baseline (laptop): 330 tests, 4,579 s. Profile: `resetDatabase()` TRUNCATE of 57 tables, 20-24 s per call (fsync per table). Argon2 about 45 ms, not a bottleneck, so T2 item 2 (cheaper hashing) was not done and no production code changed.
- After step 1 (delete only non-empty tables, replica role): 510 s, 330 tests. After step 2 (one database per worker, 3 workers): 201 s, 330 tests.
- Unit 194/194, typecheck and lint clean, locally.
- CI run 43447417295: api-static, api-e2e x3 (1m40s each), admin-static, web-static green. admin-e2e: 52 pass, 6 fail.
- The 6 admin-e2e failures are the pre-existing product defects P1-P5 from the academy RUNLOG; PR #22 changes those files. Not touched (product code, out of scope). CI-side causes found and fixed: unpublished content (`No path "prompt-engineering"`), `TRUST_PROXY_HOPS` for X-Forwarded-For, and the psql helper's hard-coded port and database.
- OPEN: `ci-ok` stays red until #22 merges. Recommend merging #22 first, then re-running this PR's CI. This is NOT confirmed green yet.

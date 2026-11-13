# Slice E run log

## 2026-11-14 · E0 · setup and baseline · done

- **Branch:** feat/academy-learner-e (from main at de478ca, which includes merged PR 25).
- **What:** setup checks passed (git user.email set, commit-msg hook present, empty commit/pr attribution in user settings, local Postgres up). The only uncommitted changes were the learner-e docs. Docs committed.
- **Checks:** baseline `ci-ok` on main (run for de478ca) is **red**. Only `api-e2e (1)` fails: `test/e2e/admin-people.e2e-spec.ts > GET /academy/me/export (the owner) > includes the private categories, only the caller's own data, and audits counts` (`expected '{"exported_at":...' not to match /own-bea|Bea|token_hash|password/i`). Every other job is green. Same failure on 2763d30; ddfaadb was green. This is pre-existing and in code E1 extends (self-export); to be investigated in E1.
- **Next:** E1 backend.
- **Needs from Fred:** nothing.

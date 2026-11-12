# Academy management: run log

The agent appends one entry per finished part (backend or frontend of a slice), newest at the bottom. On resume after a usage-limit pause, read this file first.

```text
## <YYYY-MM-DD HH:MM EAT> · slice <A|B|C|D> · <backend|frontend|pr> · <done|blocked|question>
Branch: <branch> @ <short sha>
What: <one or two lines>
Checks: <commands run and their real results>
Next: <what the next part starts with>
Needs from Fred: <none | question>
```

---

## 2026-11-12 · setup · done
Branch: n/a
What: brief, contract and build prompt written; decisions recorded in README.md.
Next: slice A backend (step 0 of build-prompt.md).
Needs from Fred: none

## 2026-11-12 · slice A · backend · done
Branch: feat/academy-admin-a
What: ADR-0022 (+ Amended-by lines, README index); `academy.publish_runs` migration (CHECKs by hand) and an additive index migration; publish-content records runs (trigger/actor from env, dry run recorded only if the DB answers within 3 s, never fails without one); `academy.catalogue:read` (admin + instructor) and nav items Courses, Content; GET /admin/academy/{courses, courses/:slug, courses/:slug/enrolments, publish-runs, content-status}; `.github/workflows/academy-content.yml` (YAML parsed OK).
Baseline (main, before any change): api typecheck/lint/test (174 tests) pass; admin typecheck passes (lint and build see the slice A frontend entry).
Checks: api typecheck, lint, unit (119 in touched folders), e2e `admin-academy-catalogue` + `admin-registry`: 23/23 pass. CLI dry run with an unreachable DATABASE_URL: exit 0, "No content was written", 2.5 s. Local publish-content to the local dev DB recorded a `cli` run.
EXPLAIN (ANALYZE, BUFFERS), 100k enrolments / 50k runs, rolled back: course enrolments list Parallel Seq Scan + sort 1,280 buffers 308 ms -> new index (course_id, created_at DESC, id DESC) 0.09 ms; "last succeeded run" Seq Scan 516 buffers 20 ms -> partial index 0.05 ms; stale-running count still seq-scans (6 ms at 50k rows; table gains hundreds of rows a year) so no index.
Contract notes: no deviation. The "403 for instructor on admin-only permission" case does not apply to slice A (every route is readable by instructors).
Next: slice A frontend.
Needs from Fred: none

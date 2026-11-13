# Admin parity: run log

The agent appends one entry per finished part, newest at the bottom. On resume, read this file first.

```text
## <YYYY-MM-DD HH:MM EAT> · <G1|G2> · <part> · <done|blocked|question>
Branch: <branch> @ <short sha>
What: <one or two lines>
Checks: <commands run and their real results>
Next: <what the next part starts with>
Needs from Fred: <none | question>
```

---

## 2026-11-13 · setup · done
Branch: feat/admin-parity (from main @ 330b8ec)
What: Step 0 checks passed: user.email set, commit-msg hook present, empty commit/pr attribution, local Postgres up (docker compose up -d; healthy). Exception recorded at Fred's instruction: `docs/04-product/academy/learner-e/` is not clean. Main now tracks an older learner-e (README, api-contract, build-prompt); Fred's newer local `build-prompt.md` was backed up outside the repo, restored over the tracked file after the fast-forward, and shows as modified. It is never staged on these branches (explicit `git add` paths only, no `commit -a`).
Next: baseline checks, then P1 parity table.
Needs from Fred: none

## 2026-11-13 · G1 · baseline + P1 parity table · done
Branch: feat/admin-parity @ 8566bd4
Baseline (main @ 330b8ec, before any change): api typecheck, lint pass; api unit 194/194 (19 files). admin typecheck, lint, build pass.

Parity table (every CLI command read in `apps/api/src/cli/commands/**`):

| CLI command | Admin page and action that does the same job | State / gap |
|---|---|---|
| `publish-content` | Academy → Content shows status and run history (read-only). Publishing stays CI-driven (ADR-0022). | **dev-only** (marked in README and CLI help) |
| `grant-access` | Learner detail and Course enrolments → Grant (`POST /admin/learners/:id/access`, `academy.access:write`, audited, same `AccessAdminService`) | **covered** |
| `revoke-access` | Same endpoint, Revoke | **covered** |
| `seed-capstone` | Content publish already upserts every path's capstone from `paths/<slug>/capstone.yaml` (`publish.service.ts:232`; both paths have one). The CLI is only a hard-coded fallback that never overwrites a published definition. | **covered by the CI content publish**, no admin button; CLI marked as dev-only fallback |
| `list-submissions` | Academy → Submissions (`GET /admin/submissions`) | **covered** |
| `review-submission` | Submissions → Review (`POST /admin/submissions/:id/review`, calls the same `CapstoneService.review`) | **covered** |
| `record-defense` | Submissions → Record defence (`POST /admin/projects/:id/defense`, calls the same `CapstoneService.recordDefense`) | **covered** (no gap, nothing to build) |
| `create-invite` | Academy → Invites → Create, and Requests → Approve (learner invites). Non-learner roles by design go through "grant role" + enrolment code (ADR-0019: staff invites wait for hiring). | **covered** |
| `list-users` | People (all accounts), Learners, Team (staff) | **covered** |
| `list-access-requests` | Academy → Requests | **covered** |
| `export-access-requests` | Requests → Export CSV (`academy.requests:export`, audited) | **covered** |
| `migrate-status` | none; shipping/migrations are out of scope | **dev-only** (marked) |
| `issue-staff-enrolment` | none. Team page text tells the admin to use the CLI. | **GAP → built here**: `POST /admin/staff/:id/enrolment-code` + Team row action |

Gaps: exactly one (`issue-staff-enrolment`). No new table, column, constraint or index needed (`identity.mfa_enrolment_tokens` already exists).
Next: P2, enrolment code endpoint (refactor `EnrolmentTokenService` so CLI and admin share one implementation), Team UI, tests, dev-only marks.
Needs from Fred: none

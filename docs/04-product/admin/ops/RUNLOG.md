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

## 2026-11-13 · G1 · build + checks · done
Branch: feat/admin-parity
What: `POST /admin/staff/:id/enrolment-code` (identity.staff:write + step-up, 201, no-store, `{code, expires_at}`); `EnrolmentTokenService` now has one private `issueIn` shared by the CLI `issue` and the new `issueForStaff` (user row locked first, so concurrent issues leave exactly one unused code); audit `identity.staff.enrolment_code_issued` in the same transaction, never the code; 409 for self, non-staff, disabled, already enrolled. Team row action "Enrolment code…" (level-3 ConfirmDialog, result Modal with mono code, Copy, Nairobi expiry, "will not be shown again"). Team/learner/MFA-reset texts no longer point at the CLI. Dev-only marks in `apps/api/README.md` (new "Operator CLI" table) and CLI help. ADR-0019 amended.
Checks (real results): api typecheck, lint pass; unit 194/194. api e2e `admin-staff-enrolment-code` 10/10 (401, 403 learner, 403 instructor, stale step-up, happy path + code really enrols, validation, 404, 409s, concurrency, audit rolled back on failure with the earlier code still valid, code absent from audit rows, audit API and stdout logs). api e2e `admin-enrolment-token`, `admin-operations` (matrix gained the route), `identity`, `admin-registry`: 4 files, 53/53. admin typecheck, lint, build pass. Playwright `admin-parity.spec.ts` 5/5 (issue + copy + new hire enrols with the code, audit shows it without the code, own row has none, wrong code refused, axe on both dialogs at 1440 and 390). Playwright `operations.spec.ts` + `v2.spec.ts`: 9 pass, 3 fail, the three legacy tests tied to P3/P4/P5 (G2 fixes them).
Not run, by Fred's instruction ("cut it down"): the full api e2e suite and the full admin Playwright suite. Only the files that share code with this change were run.
Process note: my first `pkill -f vitest` killed its own shell (exit 144), so that run was repeated.
Next: attribution check, push, PR, then G2.
Needs from Fred: none

## 2026-11-13 · G1 · pr · done
Branch: feat/admin-parity
What: PR #21 https://github.com/fredricknyangau/frixel-labs/pull/21 (base main). Commit attribution check printed nothing; PR body check printed 0.
Next: G2 (README P3) on fix/admin-defects; origin/fix/admin-defects did not exist when checked.
Needs from Fred: none

## 2026-11-13 · G2 · build + pr · done
Branch: fix/admin-defects (from main), PR #22 https://github.com/fredricknyangau/frixel-labs/pull/22
What: P1 area links from the registry (`lib/registry.ts`, first available nav item; Website has none so it is not linked), P2/P4 "Review request" wording kept as sr-only text instead of a mismatching aria-label, P3 Platform quick links built from the registry's platform area, P5 three tables made named focusable regions. One legacy-test deviation: `onboarding.spec.ts` `getByLabel("Invite link", { exact: true })` (strict-mode clash with the "New invite links" section, hidden until P2 stopped failing first). First attempt removed the aria-label entirely and broke three onboarding tests that find the button by /Review request/; fixed with the sr-only text.
Checks: admin typecheck, lint, build pass. Playwright admin-shell + v2 13/13, onboarding 5/5, operations passed in the first combined run. api typecheck exit 0, lint exit 0. Commit attribution check printed nothing; PR body check printed 0.
Not run (Fred: "cut it down"): full admin Playwright and full api suites; academy-b/c/d and reference specs were not re-run.
Needs from Fred: none

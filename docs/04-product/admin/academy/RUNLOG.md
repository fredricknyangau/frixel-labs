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

## 2026-11-13 · slice A · frontend · done
Branch: feat/academy-admin-a
What: /academy/courses (courses + paths tables), /academy/courses/[slug] (Modules & lessons, Enrolments with grant via learner search and revoke through POST /admin/learners/:id/access, Versions), /academy/content (live status, failed and stale banners, history). DataTable scroll region made keyboard focusable (fixes axe scrollable-region-focusable).
Baseline on main: api typecheck, lint, test (174) pass; admin typecheck, lint, build pass.
Checks: api typecheck, lint, test (179), test:e2e (23 files, 263 tests) all pass. admin typecheck, lint, build pass. Playwright `academy-a.spec.ts`: 7/7 pass (admin, instructor, grant+revoke, 404, axe at 1440 and 390). Screenshots reviewed (e2e-screenshots, gitignored).
Pre-existing failures, not caused by this slice: the full admin Playwright run has 8 failing tests in admin-shell, onboarding, operations and v2 specs (aria-label mismatch on table buttons, duplicate "Audit log" link, a scroll region on another page). The same 8 fail on main's frontend against the same local stack, so they are untouched here.
Playwright needed PLAYWRIGHT_CHROMIUM_PATH (installed Chromium 1248, Playwright expects 1254).
Next: PR A, then slice B backend.
Needs from Fred: none

## 2026-11-13 · slice A · pr · done
Branch: feat/academy-admin-a
What: PR #14 https://github.com/fredricknyangau/frixel-labs/pull/14 (base main). Attribution check on commits printed nothing; PR body check printed 0.
Next: slice B backend (branch feat/academy-admin-b from feat/academy-admin-a).
Needs from Fred: none

## 2026-11-13 · slice B · backend · done
Branch: feat/academy-admin-b
What: `academy.insights:read` (admin + instructor); nav item Learning; GET /admin/academy/insights/lessons (window in Nairobi days, default 30, max 366) and /insights/questions (limit 1..25); GET /admin/learners/:id now also returns `progress` and `attempts` (existing fields untouched, never answers). Sources: lesson_progress and assessment_attempts only (progress_events not needed). Output is aggregates: no learner id, name or email. The ADR-0017 source-scan test now also covers insights.service.ts and catalogue-admin.service.ts.
Checks: unit (171 in src) pass incl. new insights domain tests; e2e `admin-academy-insights` 9/9 and `admin-registry` pass (after the index change, insights re-run 9/9). Full suite runs once in the slice's checks step.
EXPLAIN (ANALYZE, BUFFERS), rolled back: lesson_progress per lesson uses lesson_progress_lesson_id_idx (100k rows, 1,661 buffers, no seq scan). assessment_attempts per lesson in a window did a Seq Scan x20, 32,840 buffers -> new additive index (lesson_version_id, created_at), Bitmap Index Scan, 71 ms for 100k matching rows. The questions query now joins attempts on lesson_version_id to use the same index.
Contract notes: no deviation. `learners_started` = learners whose first_viewed_at is in the window; `learners_completed` = of those, who have finished (so completion_rate <= 1); pass_rate = learners who passed / learners attempted in the window; the questions endpoint lists only questions that were missed at least once.
Next: slice B frontend.
Needs from Fred: none

## 2026-11-13 · slice B · frontend · done
Branch: feat/academy-admin-b
What: /academy/learning (course picker and from/to in the URL, per-lesson table with inline-SVG bars for completion and pass rate, "Most-missed questions" table, no per-learner drill-down); learner detail gains Progress (lesson by lesson) and Attempts tabs; the ADR-0017 panel on Overview stays. New `RateBar` (inline SVG, value always printed as text).
Checks: admin typecheck and lint pass; Playwright `academy-b.spec.ts` 6/6 (admin, instructor, URL-driven window, invalid range, learner tabs, axe at 1440 and 390). Screenshots reviewed. Full checks (api typecheck, lint, test, test:e2e; admin typecheck, lint, build) are recorded in the PR entry.
Note: Playwright quiz helper uses the prompt-engineering course (`what-a-model-reads-and-writes` has no prerequisite; the pilot course's quiz lesson does and answers 409 out of order).
Next: full checks, PR B.
Needs from Fred: none

## 2026-11-13 · slice B · pr · done
Branch: feat/academy-admin-b
What: full checks. api typecheck, lint pass; unit 188/188; full e2e 24 files, 272/272 (first full run had 1 failure: the admin masking walk hit the new query-only insights routes with a 400; fixed in the test, the file re-run 9/9, then the full suite re-run 272/272). admin typecheck, lint pass. Playwright `academy-b.spec.ts` 6/6. Attribution check printed nothing.
Next: slice C backend (branch feat/academy-admin-c from feat/academy-admin-b).
Needs from Fred: none

## 2026-11-13 · slice B · pr · done (PR number)
Branch: feat/academy-admin-b
What: PR #15 https://github.com/fredricknyangau/frixel-labs/pull/15 (base feat/academy-admin-a). PR body attribution check printed 0.
Next: slice C backend.
Needs from Fred: none

## 2026-11-13 · slice C · backend · done
Branch: feat/academy-admin-c
What: three additive migrations (`academy_feedback_triage` with status/staff_note CHECKs and a status index; `academy_portfolio_hide` with the hidden_reason CHECK; `academy_community_list_indexes`); permissions `academy.feedback:read|triage`, `academy.portfolios:read|moderate` (admin only); nav Capstones (catalogue:read), Feedback, Portfolios; GET/POST feedback + triage (audit `academy.feedback.triaged`, status change and note LENGTH only); portfolios list + hide/unhide (audit, reason required, 409/404; public route 404 while hidden; `GET /academy/me/portfolio` returns `portfolio.hidden` = `{reason, at}` or null); GET capstones (stage counts) and capstones/:slug/projects; GET outcomes-preview = public outcomes + `suppressed` + `as_of`.
Checks: unit (175) pass; e2e `admin-academy-community` 19/19 (after fixing two test bugs of mine: cookie resolved before building the request; a duplicate learner email) and `admin-registry` pass. Full suite runs once in the slice's checks step.
EXPLAIN (ANALYZE, BUFFERS), rolled back, 100k feedback rows / 50k portfolios: feedback status='new' Index Only Scan 0.1 ms (existing new index); status='all' Parallel Seq Scan + sort 1,227 buffers 22 ms -> Index Scan 0.065 ms; portfolios list Seq Scan + sort 625 buffers -> Index Scan 0.14 ms. Both ordering indexes are in `academy_community_list_indexes`.
Contract notes / deviations:
 - `staff_note` and the outcomes `notes` array trip the ADR-0017 key tripwire in `test/support/learner-private.ts` by name. They are not learner-private data. I added an exact-path allow-list there (`$.items[].staff_note`, `$.notes`), nothing allowed by pattern.
 - `hidden` is returned inside `portfolio` of GET /academy/me/portfolio (the response is `{portfolio, choices}`), so it is null when there is no portfolio.
 - `public_url` = `<INVITE_BASE_URL or first allowed origin>/academy/p/<slug>` (the learner-facing route in apps/web).
 - Capstone `by_stage.in_progress` = revision_requested, or not_started where every earlier stage is accepted. A project's current stage is its first stage not yet accepted.
 - Hide/unhide answer 204.
Next: slice C frontend.
Needs from Fred: none

## 2026-11-13 · slice C · frontend · done
Branch: feat/academy-admin-c
What: /academy/feedback (status tabs, triage drawer with status and note), /academy/portfolios (Public and Hidden tabs, link to the public page, "Hide for review" and "Unhide" as ConfirmDialog level 2 with a reason), /academy/capstones (definitions with per-stage counts) and /academy/capstones/[slug] (project list linking to Submissions), and an "Outcomes" tab on /academy (public figures, suppressed count, notes). Instructors see Capstones only; Feedback and Portfolios pages refuse with a clear message.
Checks: admin typecheck, lint pass; Playwright `academy-c.spec.ts` 7/7 (triage, hide + unhide, capstones, outcomes tab, instructor view, axe at 1440 and 390). Screenshots reviewed. Two real accessibility problems found by axe and fixed in my own code (an aria-label that did not contain the visible text; a link distinguished only by colour).
Next: full checks, PR C.
Needs from Fred: none

## 2026-11-13 · slice C · pr · done
Branch: feat/academy-admin-c
What: full checks. api typecheck, lint pass; unit 192/192; full e2e 25 files, 291/291 (first run, no failures). admin typecheck, lint pass. Playwright `academy-c.spec.ts` 7/7. Attribution check printed nothing.
Next: PR C number, then slice D backend.
Needs from Fred: none

## 2026-11-13 · slice C · pr · done (PR number)
Branch: feat/academy-admin-c
What: PR #16 https://github.com/fredricknyangau/frixel-labs/pull/16 (base feat/academy-admin-b). PR body attribution check printed 0.
Next: slice D backend.
Needs from Fred: none

## 2026-11-14 · follow-up · fix/admin-e2e-legacy · done
Branch: fix/admin-e2e-legacy (from main)
What: investigated the 8 older admin Playwright specs that fail on main. Reproduced all 8 on a clean main stack, then separated test causes from product causes as instructed. Fixed the three that were test-side. Left the product-side ones failing and describe them here (I changed no product code). Also bumped actions/checkout and actions/setup-node to @v5 in .github/workflows/academy-content.yml (YAML parses; the workflow itself has not been run on GitHub).
Fixed (tests or test setup):
 1. admin-shell "staff: enrol an authenticator..." first failed on `getByRole('link', {name:'Audit log'})` matching two links (the sidebar and the "Recent activity" card on the home page): scoped the click to the sidebar. (The test then reaches a product defect, see P1.)
 2. operations "learners: search, grant and revoke": `getByRole('button', {name:'Search'})` matched the shell's later-added "Search or jump to..." button: now `exact: true`.
 3. operations "a risky action asks for a fresh authenticator code": every E2E account has the same masked email (`e•••••@example.com`) and the development database accumulates them, so the Team row for the promoted learner matched 37 rows. `createAccount` now takes an optional display name; the test uses a unique one and finds the row by name.
Still failing, caused by product code (not changed; each needs a product fix and then the existing test passes without edits):
 P1. admin-shell "staff: enrol an authenticator...": the home page product list and the product switcher link to `/site` (`base_path` of the Website area), but only `/site/leads` exists (`apps/admin/src/app/(console)/site/` has no page.tsx), so the link and its Next.js prefetch answer 404. The test fails on its console-error check ("Failed to load resource: 404"). Fix: add a `/site` page (or redirect) or link areas to their first nav item.
 P2. onboarding "approve a request in the drawer..." and "a second decision on the same request is refused...": axe `label-content-name-mismatch`. `apps/admin/src/app/(console)/academy/requests/requests-table.tsx:124` gives the applicant-name button `aria-label={`Review request from ${r.name}`}`, which does not contain its visible text (WCAG 2.5.3 Label in Name). Fix: drop the aria-label or make it start with the visible name.
 P3. v2 "shell comes from the registry: ... instructor does not see ... audit": `apps/admin/src/components/console-shell.tsx` (the "Platform" quick links shown inside product areas, around line 255-285) hard-codes "Home" and "Audit log" for every staff member. An instructor, who lacks `platform.audit:read`, therefore sees an "Audit log" link to a page that refuses them, and the navigation is not purely registry-driven as ADR-0021 and the brief say. Fix: build those links from the registry response and its permission filtering.
 P4. v2 "axe passes on the main screens at 1440px": the same label-in-name defect as P2, on /academy/requests (13 buttons).
 P5. v2 "axe passes on the main screens at 390px": axe `scrollable-region-focusable` on horizontally scrolling tables that are not keyboard focusable: the permission table on /team (`team/page.tsx:45`), the table on /settings (`settings/page.tsx:30`) and a table on /products. A complete axe probe of the 14 pages in that test found exactly these (plus P4); nothing else. Fix: give each scroll container `tabIndex={0}`, `role="region"` and an accessible name (DataTable already does since slice A).
Result: after the test fixes, the full admin Playwright suite on main code is 38 passed, 6 failed (all in the list above). The tests for slices A to D all pass.
Needs from Fred: decide whether to fix P1 to P5 in product code (small; I can do it on a branch).
fix/admin-decisions
## 2026-11-15 · follow-up · fix/admin-decisions · done
Branch: fix/admin-decisions (from main)
What: restored PR #10's two commits that never reached main (8c3c5fc, 3621cb0), cherry-picked and merged onto v2. Restored: (1) a staff member's FIRST authenticator enrolment needs a single-use, 24 h code issued with the CLI (`issue-staff-enrolment`; `mfa_enrolment_tokens`; the Set-up-your-authenticator screen asks for it); (2) `enrolments.source` also allows `admin_grant` and `invite_grant`, with a backfill from `granted_by`; (3) the registry carries an optional `publicUrl` (interim Vercel URLs); (4) the .env.example health URLs; (5) ADR text; (6) the test that ignores expected 401/403 console lines.
Conflicts (8 files) and how each was resolved, always toward v2:
 - `identity.module.ts`: kept v2's exports (ThrottlerModule, StaffThrottlerGuard, ...) and added `EnrolmentTokenService`.
 - `platform/products.config.ts`: kept v2's registry (areas, nav, the slice A to C items). v2 had dropped the `publicUrl` field that Fred's decision asked for, so I added it back as a required-but-nullable field on the existing entries (academy and site get the interim URLs, the rest null). This adds to v2 and changes none of its behaviour. The commit's rewording of the site summary was not taken.
 - `admin/.../team/page.tsx`: kept v2's page and added the sentence about the operator-issued enrolment code.
 - `learners/[id]/learner-actions.tsx`: the file had moved to `academy/learners/[id]/` in v2; the one-sentence copy change was applied at the new path and the old path stays deleted.
 - `e2e/support/session.ts`: kept v2's `signInAsNewStaff(role)` and added the enrolment-code step for any role.
 - ADR-0018, ADR-0019 and the ADR README: kept v2's "Accepted 2026-11-11" status lines; the commit's body text about the enrolment code merged in; the README row for 0019 now mentions the operator-issued enrolment code.
No conflict changed v2 behaviour, so no STOP was needed. The restored feature itself changes sign-in for new staff (a code is now required for the first enrolment), which is the decision being restored.
Migration: `20261108100233_admin_decisions` renamed `20261115090000_admin_decisions` (after the latest on main and after slice D's two migrations, so the order is right whichever merges first). It widens `enrolments_source_check` (drop and recreate, every old value stays valid) and creates `identity.mfa_enrolment_tokens`. Never applied anywhere shared; applied to my local database only.
Checks (every exit status read): api typecheck 0, lint 0, unit 192/192; admin typecheck 0, lint 0, build 0; full api e2e 26 files, 299/299 (includes the restored `admin-enrolment-token` spec and the updated helpers); admin Playwright 44 tests: 36 pass, 8 fail, and the 8 are exactly the legacy failures (see the fix/admin-e2e-legacy entry): admin-shell now passes the enrolment-code steps and stops at the old "Audit log" selector. No new failure. Attribution check printed nothing.
Needs from Fred: apply `20261115090000_admin_decisions` to production deliberately; until staff are issued enrolment codes (`npm run cli -- issue-staff-enrolment --email ...`) NEW staff cannot enrol an authenticator. Existing enrolled staff are unaffected.
## 2026-11-13 · slice D · backend · question
Branch: feat/academy-admin-d (created from feat/academy-admin-c; no slice D code written yet)
What: Slices A, B and C are done and open as stacked PRs #14 (A, base main), #15 (B, base A), #16 (C, base B). I stopped at the start of slice D because of a conflict the contract does not settle (STOP rule: contract, ADRs and code disagree).
The conflict: the erasure in api-contract.md says "delete every ADR-0017 private row for the user", and ADR-0017 lists **decision records** (and AI-use disclosures) as private categories. But `academy.decision_records` has the trigger `decision_records_immutable BEFORE UPDATE OR DELETE ... EXECUTE FUNCTION academy.forbid_modification()` (migration 20261106154405_academy_v2_study). It raises on every DELETE and UPDATE, including the cascade from `learner_projects`, for every role. So erasure cannot delete (or anonymise) decision records today, and the slice D e2e requirement "rows in EVERY private table ... all gone" cannot be met. Everything else the erasure needs is deletable: journal, study sessions, focus blocks, method trials, review items, map twigs, preferences, setup progress, lesson notes, reflections, AI-use disclosures (no trigger), portfolio items and the portfolio. Rows that stay by design (immutable, kept for aggregates): enrolments, progress and progress events, assessment attempts, attempt reveals, milestone submissions and reviews, capstone defences.
Why I did not just fix it: the fix changes an existing integrity guard (a trigger) in a migration, which is outside what you approved (additive migrations only; STOP on altering existing constraints).
Options:
 1. (Recommended) One additive migration that replaces ONLY `decision_records_immutable`: a dedicated function that still forbids UPDATE and forbids DELETE unless the transaction has set `SET LOCAL frixel.erasure = 'on'`. Only the erasure transaction sets it. The shared `forbid_modification()` and every other immutable table stay untouched. A test proves a plain DELETE and a plain UPDATE are still refused and that only the erasure path can delete. Cost: the guard is now bypassable by any code that can run `SET LOCAL`, i.e. by the application itself; DB access control is unchanged.
 2. Keep decision records on erasure and say so in the ADR and the UI ("capstone writing you chose to keep is retained"). Weaker for the Data Protection Act, 2019 erasure story, because they are free text the learner wrote.
 3. Change the product rule: decision records are not private once submitted. That contradicts ADR-0017 item 1 and needs an ADR amendment.
Also decided by default unless you say otherwise: erasure will also delete the learner's pilot feedback text (personal free text; not in the contract list, deleting more is the safe side), and the staff export includes the feedback text.
Checks: none run for slice D.
Next: when you answer (1, 2 or 3), I continue slice D from `GET /admin/people` onwards. Slices A to C need no change.
Needs from Fred: choose option 1, 2 or 3 for decision records on erasure.

## 2026-11-13 · slice D · backend · answered
Branch: feat/academy-admin-d
What: Fred answered 2026-11-13. (1) Decision records on erasure: option 1, implemented as `20261114090000_decision_records_erasure_guard` and recorded in ADR-0022 (item 7) and on ADR-0017's amendment line. (2) Erasure also deletes pilot feedback; the staff export includes it. (3) The law is the Kenya Data Protection Act, 2019 (No. 24 of 2019); the two "2022" mentions on this branch were corrected. (4) #14, #15, #16 merged, #17 reverted the homepage draft; origin/main merged into this branch (clean). PR D will use --base main.
Additional implementer decision, same principle: the learner's access-request rows cannot be deleted (an append-only decision row references them with a RESTRICT foreign key), so erasure overwrites their name, email, motivation and IP hash with placeholders (ADR-0022 item 8).
Next: slice D endpoints, starting with GET /admin/people.
Needs from Fred: none

## 2026-11-14 · slice D · backend · done
Branch: feat/academy-admin-d
What: migrations `decision_records_erasure_guard` (replaces only the decision_records trigger, option 1) and `people_indexes` (additive); permissions `academy.requests:export`, `platform.people:read`, `platform.dsar:write` (admin only); nav People (platform area). Endpoints: GET /admin/people and /people/:id; POST /people/:id/export (JSON attachment, audit `platform.dsar.exported` with section counts); POST /people/:id/erase (step-up, reason, `confirm_email` compared case-insensitively and never echoed; 409 for staff, for the caller and for an already-erased account; one transaction; audit `platform.dsar.erased` with counts); GET /api/v1/academy/me/export (the owner, private categories included, audit `academy.learner.self_exported`); GET /admin/access-requests/export (CSV, max 5,000 rows, masked unless include_emails=true, audit `academy.requests.exported`).
Checks: unit (177) pass; e2e `admin-people` 21 tests: all pass (a first full run had 5 failures: two real issues fixed below, three test issues) plus `admin-registry` pass. The slice's full suite runs once in the checks step.
Real issues found by the tests and fixed in code: (1) the owner export returned 500 because `focus_blocks.paused_total_ms` is a BigInt and cannot be JSON-serialised; `snakeKeys` now converts it. (2) People detail returned a non-null `academy` for a staff member whose only link was the invite they accepted; invites alone no longer count as an Academy footprint (null unless enrolments, access requests or a portfolio exist; invites are still counted when it is non-null).
Erasure covers every academy table with a `user_id` column: a test reads `information_schema` and asserts every such table is empty for the erased user except the kept ones (assessment_attempts, attempt_reveals, enrolments, learner_projects, lesson_progress, progress_events), so a future private table that the erasure forgets fails the test. Also asserted: decision records are deleted only inside the erasure (plain DELETE and UPDATE still refused, UPDATE refused even with the flag on, flag does not leak to later statements, forbid_modification() tables still refuse), the whole erasure rolls back when the audit write fails (decision records included), sessions are revoked, credentials and MFA deleted, the user anonymised, access requests overwritten (their append-only decision row stays), invites anonymised, the public portfolio 404s, aggregates still count the erased learner's progress.
EXPLAIN (ANALYZE, BUFFERS), 100k accounts, rolled back: People page seq scan + sort 21 ms -> 0.08 ms; role filter seq scan 13 ms -> 0.19 ms; invites for a person seq scan 131 ms -> 0.77 ms (all in `people_indexes`).
Contract notes / deviations: (a) erasure also overwrites the learner's access requests and anonymises their invites (decided above); (b) export throttle 10 per 10 minutes, erase 5 per 10 minutes, learner export 5 per 10 minutes, all per signed-in user (`StaffThrottlerGuard` keys on the session user, also used for the learner route); (c) the CSV audit row stores `search_used: true|false`, not the search text, because a search can be an email address; (d) the staff export shows `granted_via` ('admin', 'cli', 'invite') instead of `granted_by`, so another person's id never appears in someone's export; (e) the staff export includes the staff `staff_note` on feedback and the reason on an access-request decision, both written about the person.
Next: slice D frontend.
Needs from Fred: none

## 2026-11-14 · slice D · frontend · done
Branch: feat/academy-admin-d
What: /people (search, role and status filters, Products column) and /people/[id] (DetailPage: identity with audited reveal for learners, Academy footprint, data-rights text, "Export data" action that downloads the JSON, Danger zone "Erase personal data" as ConfirmDialog level 3 with reason, the person's typed email and an authenticator code); "Export CSV" with an "Include full emails" checkbox (off by default) on /academy/requests for admins (a plain GET form, so the browser downloads the file). Staff accounts, your own account and already-erased people show an explanation instead of the erase action. The Team page's reference permission list now includes the permissions added by slices A to D (it was missing A to C). `ConfirmDialog` gained an optional `typedField` prop (additive; existing callers unchanged).
Checks: admin typecheck, lint pass; Playwright `academy-d.spec.ts` 9/9 (people search and filters, export download, erase happy path with audit log, wrong email refused, staff and self have no erase, CSV masked and unmasked, instructor refused, axe at 1440 and 390 including the open erase dialog). Screenshots reviewed.
axe on the full /academy/requests page still fails on the pre-existing table `aria-label` mismatch (it also fails on main); my axe check there is scoped to the new export form. That belongs to fix/admin-e2e-legacy.
Next: full checks, PR D.
Needs from Fred: none

## 2026-11-14 · slice D · backend · fix after the first full run
Branch: feat/academy-admin-d
What: the first full e2e run had 3 failing tests (admin-pii masking walk, admin-foundation, admin-people), all caused by my audit rows for `academy.learner.self_exported` and `platform.dsar.erased`, which listed counts under category names such as `journal_entries` and `lesson_notes`. The audit log is readable by staff, so those names (and the per-category amounts) contradict ADR-0017, and the privacy tripwire correctly rejected them. Both audit rows now record ONE total (`private_rows`, `private_rows_deleted`) next to the non-private counts, and the tests assert that no private category name appears in either row. admin-pii, admin-foundation and admin-people re-run: 3 files, 53/53. The full suite is re-run next.
Needs from Fred: none

## 2026-11-14 · slice D · backend · lint fix
Branch: feat/academy-admin-d
What: the second full run showed the API lint step failing (my admin-people spec used `$queryRawUnsafe`, forbidden by ADR-0012). I had not caught it earlier because I only read the tail of each step's output. The helper now uses a tagged template over a hard-coded, `information_schema`-checked list of the user-keyed tables (a new such table fails the test until the erasure and the list are updated). `eslint .` passes, `admin-people` 21/21. That run's e2e result was discarded and the full suite is restarted, with every step's exit status recorded.
Note: a machine restart wiped /tmp (and the running test) once during this slice; the run was restarted from the committed branch.
Needs from Fred: none

## 2026-11-14 · slice D · pr · done
Branch: feat/academy-admin-d
What: final full checks, every step's exit status read: api typecheck 0, lint 0, unit 194/194; admin typecheck 0, lint 0, build 0; full api e2e 26 files, 312/312. Playwright `academy-d.spec.ts` 9/9. Attribution check on the 10 commits printed nothing; author is Fred. origin/main is merged into the branch.
Next: PR D number, then fix/admin-e2e-legacy and fix/admin-decisions.
Needs from Fred: none

## 2026-11-14 · slice D · pr · done (PR number)
Branch: feat/academy-admin-d
What: PR #18 https://github.com/fredricknyangau/frixel-labs/pull/18 (base main). PR body attribution check printed 0.
Summary of the four PRs: A #14, B #15, C #16 (all merged by Fred), D #18 (open).
Next: follow-ups fix/admin-e2e-legacy and fix/admin-decisions, each from main.
Needs from Fred: none

## 2026-11-15 · final · done
Summary of the Academy management work and the two follow-ups.
PRs: A #14, B #15, C #16 (merged by Fred); D #18 (open, base main); follow-ups #19 fix/admin-e2e-legacy (open) and #20 fix/admin-decisions (open).
Endpoints added: A courses, course detail, enrolments, publish-runs, content-status; B insights lessons and questions, learner detail progress and attempts; C feedback list and triage, portfolios list and hide/unhide, capstones and capstone projects, outcomes preview; D people list and detail, person export, person erase, learner self-export, access-request CSV export.
Migrations added (all additive except the one trigger replacement): publish_runs; catalogue indexes; insights index; feedback triage; portfolio hide; community list indexes; decision_records erasure guard (replaces one trigger, Fred's option 1); people indexes; and, in #20, admin_decisions (widens a CHECK, adds the enrolment-token table).
Screens: Courses, Course detail, Content, Learning, learner Progress and Attempts tabs, Feedback, Portfolios, Capstones, Outcomes tab, People, Person (export, erase), requests CSV export.
Final checks per PR are in each PR entry above; all passed with every step's exit status read, except the 8 legacy Playwright failures documented in #19 (6 remain, product-code causes P1 to P5).
Could not verify: the content workflow has run on GitHub only as far as Fred reported (first publish succeeded); nothing here runs against production.
Risks to know: erasure is irreversible (guards: step-up code, typed email, reason, audit, rate limit); the decision-records trigger is now bypassable by code that can run SET LOCAL; #20 makes first-time staff enrolment need an operator-issued code.
After merging: apply #18's and #20's migrations to production deliberately; issue enrolment codes to any new staff; decide whether to fix P1 to P5 in product code.
main

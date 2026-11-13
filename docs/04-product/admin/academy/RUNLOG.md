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

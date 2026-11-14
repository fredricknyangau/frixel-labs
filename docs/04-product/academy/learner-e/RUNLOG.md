# Slice E run log

## 2026-11-14 · E0 · setup and baseline · done

- **Branch:** feat/academy-learner-e (from main at de478ca, which includes merged PR 25).
- **What:** setup checks passed (git user.email set, commit-msg hook present, empty commit/pr attribution in user settings, local Postgres up). The only uncommitted changes were the learner-e docs. Docs committed.
- **Checks:** baseline `ci-ok` on main (run for de478ca) is **red**. Only `api-e2e (1)` fails: `test/e2e/admin-people.e2e-spec.ts > GET /academy/me/export (the owner) > includes the private categories, only the caller's own data, and audits counts` (`expected '{"exported_at":...' not to match /own-bea|Bea|token_hash|password/i`). Every other job is green. Same failure on 2763d30; ddfaadb was green. This is pre-existing and in code E1 extends (self-export); to be investigated in E1.
- **Next:** E1 backend.
- **Needs from Fred:** nothing.

## 2026-11-14 · E1 · backend · done

- **Branch:** feat/academy-learner-e (draft PR #26, opened early because CI runs on pull requests only).
- **What:** ADR-0024 (+ amendment line on ADR-0017 and the index). Migration `20261117090000_academy_learner_profile_study_time` (named after the latest existing migration so history stays ordered). Routes: `GET/PATCH /academy/me/profile`, `PUT /academy/me/study-windows`, `PATCH /academy/me/preferences` (next to the existing PUT), `POST /academy/me/blocks/:id/finish`, `GET /academy/me/feedback`, `PATCH /auth/me`, `POST /auth/password`, `GET /auth/sessions`, `POST /auth/sessions/revoke-others`, `DELETE /auth/sessions/:id`. `GET /academy/me/week` gained `timeZone` and `nextWindow`. Pure rules in `domain/study.ts` (ranges, presets, finish decision, `weekStartInZone`, window validation, `nextStudyWindow`). Self-export has `private.learner_profile` and `private.study_windows`; erasure deletes both; the ADR-0017 tripwire has the new keys.
- **Migration safety:** the three widened CHECKs accept every existing value: focus 12/25/50 and break 3/5/10 sit inside 5-120 and 1-30, the old target range 1-14 sits inside NULL-or-1-28, and `DROP NOT NULL` relaxes only. `DROP CONSTRAINT` + `ADD CONSTRAINT` therefore cannot fail validation. No other existing object changed.
- **Contract deviations (all recorded in api-contract.md, "Amendments"):** validation errors are 400 not 422 (that is what every existing endpoint answers, and "as existing DTO errors do" is the contract's own rule); no FK on the new tables (learner_preferences, the named pattern, has none, and no Academy table references the identity schema); export keys nest under `private` because `profile` is the account record; feedback list is `{items, nextCursor}`; step columns of section 7 are NOT in this migration (not in contract section 2; they go in PR 2's migration); identity audit rows `identity.password.changed` and `identity.sessions.revoked` (counts only).
- **Baseline note:** main's `ci-ok` was red from one flaky assertion (`/Bea/i` matched hex inside an id in the self-export test). Fixed by matching the name as a whole word.
- **Bug caught by CI:** an inline comment swallowed `reviewDue` and `next` in the week response; fixed in b455937.
- **Query plans:** `test/e2e/learner-plans.e2e-spec.ts` runs `EXPLAIN (ANALYZE, BUFFERS)` for the windows read and the feedback list on seeded data (2 000 windows, 3 000 notes), prints them in the CI log and proves each query can use its index (`study_windows_user_id_weekday_start_minute_idx`, `pilot_feedback_user_id_created_at_idx`) with seq scans disabled. The default plans on tables this small are sequential scans, which is correct. Local EXPLAIN was not run (tests run on CI only).
- **Checks:** api-static, api-e2e (1-3) green on CI.
- **Next:** E2-E5 web.
- **Needs from Fred:** nothing.

## 2026-11-14 · E2 · frontend · done

- **What:** `/learn/profile` with the five sections and summary card; Profile in the avatar menu and the sidebar footer. `DurationControl` (presets + custom, range shown) in the plan step, the timer's break offer, preferences and onboarding; `TargetControl` ("No target", 3/5/7, custom 1-28) in onboarding, preferences and the dashboard goal. "I'm done" with an inline confirm ("Log 18 min and finish?") and the under-one-minute message, in a `TimerPanel` that replaces two duplicated panel blocks. Dashboard "next study window" line; null target shows "3 sessions this week".
- **Deviations:** the Next.js docs under `node_modules/next/dist/docs` are blocked by Fred's permission settings, so no new Next API was used; only patterns already in this repo. Time zone is a datalist search with a "Use my browser's zone" button, because the API cannot say whether a profile row exists yet (so "default to the browser's zone on first save" is a button, not automatic).
- **Checks:** typecheck and lint clean locally; web-static and web-e2e green on CI (profile save and reload, windows add/overlap/save, custom 37 min start and "I'm done", axe at 390 and 1440 on profile, portfolio, study and dashboard).

## 2026-11-14 · E3 · done

- **What:** Portfolio nav item after Journal (compact: inside the existing More sheet, so the bottom nav stays at five). Portfolio states empty, private, public, hidden; Copy link (Clipboard API with select-and-copy fallback, live announcement); Preview (`target=_blank rel=noopener`); hidden notice; "Download my data" with 401, 429 and network messages.
- **Deviation:** the API has no `public_url` field and adding one would need a new env var for the Academy's public origin. The public address is built **on the server page** from the single host configuration (`config/hosts.ts`, ADR-0016), absolute in host and path mode; the client never builds it.
- **Checks:** web-e2e green (empty, public + copy + preview, hidden, download and its failure modes).

## 2026-11-14 · E5 · done

- **What:** "Your feedback" list in Portfolio and data: status pill, sent and updated dates, "Show more", empty state "You haven't sent feedback yet." The staff note never reaches the browser (API test + Playwright check).
- **Checks:** web-e2e green.

## 2026-11-14 · E4 · audit findings (before fixes) · in progress

Evidence: CI job `web-audit` (artifact `ui-audit`, 225 screenshots: 15 pages x 5 widths x cream, graph and Plain reading, plus `metrics.json` and the site homepage at 390 and 1440). UI-NOTES.md does not exist, so there are no extra items. Screenshots stay in the artifact (14-day retention), not in git.

| # | Page(s) | Width | Problem | Rule broken | Fix |
|---|---|---|---|---|---|
| 1 | all | all | No horizontal overflow found (0 of 225), and the no-scroll assertion at 360 passes on every page | none | no change needed |
| 2 | dashboard, review, map, portfolio, profile, course, lesson, capstone | all | Page title is 30, 32, 36, 56 px at weights 500 and 600 | one heading scale | one `.fx-title` (2rem, 600) for app pages; notebook pages keep the hand-title as their documented variant |
| 3 | all | all | Page container: max width 768, 896, 1120, 1152 or 1280; side padding 0, 20 or 40 px | one container and gutter | `.fx-page` (1120) and `.fx-page-narrow` (768), padding 16 / 20 px |
| 4 | dashboard, boards, profile, session tools | all | Card padding 14, 16, 20, 22, 24 px; border colour varies | one card style | one card: `rounded-xl border border-border p-5 medium:p-6`; hero and tool panels follow the same padding |
| 5 | dashboard, profile, onboarding | 360 | Weekly-target chips 42-43 x 44 px | 44 px targets | `min-w-11` on chips |
| 6 | roadmap | 360 | Map / List toggle 55-59 x 40 px | 44 px targets | `min-h-11` |
| 7 | study, plan | 360 | An input 272 x 37 px | 44 px targets | `min-h-11` |
| 8 | all learner files | all | 105 hard-coded `#B5B5B5` / `#8A8A8A` text colours (53 + 52), plus other hex values | tokens only | two new learner tokens with the same values (no existing token changes) and a replace; contrast unchanged |
| 9 | 20 learner files | all | 15 `lg:`, 10 `md:`, 32 `sm:` mixed with the learner `medium` / `expanded` variants | learner breakpoints only | `lg:` becomes `expanded:` (same 1024); `sm:` and `md:` deferred (need a visual review per page, 640 and 768 have no learner equivalent) |
| 10 | all | all | No shared loading / error pattern (no `loading.tsx` under learner routes) | one state pattern | deferred to E8 (PR 2), which adds loading boundaries |
| 11 | all | all | Focus ring and reduced motion: shared `focusRing`, 7 `prefers-reduced-motion` rules | focus, motion | no change needed |

## 2026-11-14 · E4 · done

- **Counts:** 11 findings. Fixed 7 (#2 titles, #3 container, #4 cards, #5, #6, #7 tap targets, #8 colours). Partly fixed 1 (#9: `lg:` became `expanded:`, same 1024 px). No change needed 2 (#1 overflow, #11 focus and motion). Deferred 1 (#10 loading/error pattern: E8 in PR 2 adds the loading boundaries).
- **Deferred inside #9:** 32 `sm:` and 10 `md:` uses. They are 640 and 768 px, which have no learner equivalent; moving them to 600 or 1024 changes layouts and needs a per-page visual review.
- **After-audit (run 43513700896):** 0 of 225 captures overflow. Page titles on app pages are all 32 px / 600. Containers are 1120 or 768 px with 20 px padding (notebook pages and the session workspace keep their own frame: documented variants). The remaining small targets at 360 are two native checkbox inputs inside 44 px labels (the label is the target). Card shapes still vary by border colour (hero and tool panels use accent or neutral tints on purpose); padding is now 20 / 24 px everywhere except two paper boards.
- **Still hand-titled (documented variant, not a defect):** study, plan, journal, method, welcome use the notebook `HandTitle` (40-48 px, 700).
- **(site) untouched:** `git diff origin/main...HEAD` over `app/(site)`, `components` and `config` is 0 lines; `globals.css` only gained new tokens (`--color-fx-muted`, `--color-fx-subtle`) and new classes (`.fx-page`, `.fx-page-narrow`, `.fx-title`, `.fx-card`). The homepage captures before and after have identical dimensions (390 x 20186) and the same layout when viewed; the PNG bytes differ, which I could not pixel-diff (no image library here), most likely the animated hero. Not proven byte-identical.
- **Checks:** ci-ok green on 50cc035 (web-static, web-e2e incl. axe at 390 and 1440 and the 360 no-scroll assertion on 14 pages, web-audit, api-e2e 1-3, admin).

## 2026-11-14 · PR 1 · E1-E5 · done

- **Branch:** feat/academy-learner-e. **PR:** #26 (marked ready for review; body has per-part delivery, endpoints, migration summary, E4 counts, real check results, what could not be verified, risks and "After merging: apply the migration to production"). The attribution check over `main..HEAD` printed nothing; the PR body check printed 0.
- **Checks:** `ci-ok` green on 50cc035.
- **Next:** PR 2 (E6-E8) on feat/academy-learner-journey, based on this branch.
- **Needs from Fred:** review and merge #26; apply the migration to production.

## 2026-11-14 · E6-E8 · journey, guided sessions, fast navigation · done

- **Branch:** feat/academy-learner-journey (based on feat/academy-learner-e). **PR:** #27, base `feat/academy-learner-e`.
- **What:** E8 speed first (loading skeletons for every learner route, parallel shell reads, pressed state via `useLinkStatus`, "Waking up the server…" after 3 s, before/after timing job), then E6 (two-question onboarding, goal on the profile, one-time tip), E7 (server-recorded steps with an additive migration `20261118090000_academy_session_steps`, locked stepper, Check restyle with paper tokens, own sessions, Start now, lessons unlock in path order with 403 `lesson_locked`), then the E8 regrouping into Today / Path / Review / Me and `journey.md`.
- **Decisions the contract did not settle:** (1) every lock inside a path, authored or path order, answers 403 `lesson_locked`; a course outside a path, or with unmet required courses, keeps 409 `prerequisite_not_met`. This changes authored locks inside paths from 409 to 403, as section 7 says; existing tests updated. (2) Authored `requires` still lock even for a learner with progress past them (that is the pre-existing behaviour); the "keeps access" waiver applies to the new path-order rule. (3) The step columns went into a second migration, as the build prompt allows.
- **Not done / could not verify:** no `vercel.json` region was added: the repo has no Vercel or Render config and I cannot see where they run, so I did not guess (flagged in the PR). Numbers are from CI with a localhost API.
- **Timing (CI, throttled phone, median of 3):** tap to new screen 309 / 338 / 320 ms before, 213 / 187 / 275 ms after (Dashboard, Roadmap, Review). Tap to full content 409 / 457 / 385 ms before, 655 / 636 / 678 ms after: slower by 200-250 ms here, under the 2 s target; see the PR for why.
- **Flaky CI seen, unrelated:** `site-leads` returned 401 once on an admin step-up and passed on re-run; one `admin-e2e` v2 redirect test timed out once and passed on the next run.
- **Checks:** `ci-ok` green on the last commit.
- **Needs from Fred:** review and merge #26, then #27; apply both migrations to production in order (`20261117090000`, then `20261118090000`); check the Vercel and Render regions against Neon (eu-central-1).

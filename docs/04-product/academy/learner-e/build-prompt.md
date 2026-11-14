# Build prompt: Academy slice E (learner side)

One Claude Code session, auto mode, in the main `frixel-labs` checkout. Two stacked PRs: `feat/academy-learner-e` (E1–E5, against `main`) and `feat/academy-learner-journey` (E6–E8, against the first). It builds the parts in order. Fred's jobs are to:

- review and merge the PR;
- apply its migration to production;
- confirm that no commit or PR carries co-author or AI attribution.

Read with: [`README.md`](README.md) (brief and decisions) and [`api-contract.md`](api-contract.md) (binding).

---

## 0. Fred: before launching (about 5 minutes)

1. **Wait for the earlier work.** #18, #19, #20 and the admin parity PRs (G1, G2) must be merged, and their migrations applied to production. Slice E extends D's export and erasure code.
2. **The docs are in place.** The folder `docs/04-product/academy/learner-e/` is already there, untracked; the agent commits it.
3. **Launch.** Run `claude` in the repo, switch to auto mode, and paste §2. The agent does the attribution, clean-tree and local-database checks itself.

**If the Pro usage limit stops it:** after the reset, type:

```text
Continue Academy slice E. Read docs/04-product/academy/learner-e/RUNLOG.md and git log -5, then resume exactly where it stopped.
```

**Optional:** to make sure particular UI problems get fixed, add them to `docs/04-product/academy/learner-e/UI-NOTES.md` before launching, one line each (page, screen width, what looks wrong). The agent reads it in the audit.

---

## 1. Rules for this run

1. **Contract first.** `api-contract.md` is binding. A needed change goes into it in the same commit, with a RUNLOG entry.
2. **Scope.** The run may touch only these paths:
   - `apps/api/**`;
   - `apps/web/**`, the learner app only: `app/(academy)/(learner)/**`, `features/learn/**`, `features/study/**`, and shared files only under the contract's §6 rule;
   - `docs/02-adr/**`;
   - `docs/04-product/academy/learner-e/**`.

   It must never touch `apps/admin/**`, `app/(site)/**` or `content/**`. In `.github/` it may only extend `workflows/ci.yml` with a learner-app Playwright job that also uploads the E4 screenshots as an artifact.
3. **ADR-0017 still holds.** The new data is learner-private. No staff route reads it.
4. **Approved schema changes are exactly the contract's §2**: two new tables, three widened CHECKs and one `DROP NOT NULL`. Any other change to an existing column, constraint or index means STOP.
5. **Approved auth changes are exactly the new routes in §3 "Account"**. Session lifetime, cookie attributes, rotation, CSRF, CORS and step-up don't change.
6. **No new dependencies**, with one exception. If `apps/web` has no Playwright setup, adding `@playwright/test` and `@axe-core/playwright` to `apps/web` devDependencies is approved, at exactly the versions `apps/admin` already uses.
7. **Safety.** No production access, no destructive commands.
8. **History stays Fred's.** No `Co-Authored-By:`, no "Generated with", no claude.ai link and no AI attribution in any commit or PR. Never use `--author`, never edit git config, never use `--no-verify`.

---

## 2. The prompt (paste into Claude Code, auto mode)

```text
ROLE
You are the engineer building "Academy slice E: learner profile, study-time choice, portfolio sharing and UI
consistency" in the frixel-labs monorepo (~/Dev/Projects/Personal/frixel-labs). Stack: NestJS + Prisma +
PostgreSQL in apps/api; Next.js 16 App Router + React 19 + Tailwind v4 in apps/web (the learner app lives in
app/(academy)/(learner) and features/learn, features/study). You work ALONE, in AUTO MODE, on ONE branch,
feat/academy-learner-e, and open a pull request against main for E1-E5, then a second PR for E6-E8 as
described below. Build the parts in order
without waiting for approval between them. Stop only for the STOP conditions. Fred has approved the plan,
the decisions in README.md, the schema changes in api-contract.md §2, the new auth routes in §3, the push of
this branch and this one PR. That approval covers what AGENTS.md §10 and CLAUDE.md ask you to confirm.
Nothing beyond it.

READ FIRST, IN ORDER
1. AGENTS.md, CLAUDE.md, .claude/rules/*, .claude/skills/* (plan-feature, database-change, implement-feature,
   review-change). Follow them.
2. docs/04-product/academy/learner-e/README.md, api-contract.md (BINDING), RUNLOG.md if present, UI-NOTES.md if
   present.
3. ADRs 0012, 0016, 0017, 0022. docs/04-product/admin/academy/RUNLOG.md (slice D notes on export and erasure).
4. API code: apps/api/src/modules/academy (domain/study.ts and study.spec.ts, dto/study.dto.ts,
   services/study/*.ts especially session.service.ts, preferences.service.ts and overview.service.ts,
   controllers/study.controller.ts, controllers/learner-export.controller.ts, services/data-rights.service.ts,
   services/portfolio.service.ts, the pilot feedback service), apps/api/src/modules/identity (auth.controller.ts,
   services/auth.service.ts, password.service.ts, session.service.ts, domain/password-policy.ts, lockout.ts,
   repositories/session.repository.ts), prisma/schema/*.prisma, the migration 20261106154405_academy_v2_study,
   test/support/learner-private.ts, test/e2e/* for study, auth and admin-people.
5. Web code: app/(academy)/(learner)/layout.tsx and every page under learn/, features/learn/shell/*
   (nav-items.tsx, app-bar.tsx, learner-shell.tsx, layout-state), features/study/* (types.ts,
   portfolio-editor.tsx, the timer and plan components, the onboarding form), src/lib/api.ts, the learner
   parts of globals.css (the medium/expanded custom variants), apps/web/package.json.
6. node_modules/next/dist/docs/ for the installed Next.js version before changing apps/web.
If RUNLOG.md shows work already done, RESUME from its last entry. Never redo a finished part.

STEP 0 (only if RUNLOG.md does not exist)
- Do Fred's setup checks yourself: git config user.email is set; the commit-msg hook exists in
  "$(git rev-parse --git-path hooks)"; ~/.claude/settings.json has empty commit and pr attribution; the local
  database is up (docker compose up -d if not; apps/api/.env must point at localhost, and you must not print it).
  If a check fails, STOP with a question.
- git status must be clean apart from docs/04-product/academy/learner-e/. Otherwise STOP with a question.
- git switch main && git pull --ff-only && git switch -c feat/academy-learner-e
- Create docs/04-product/academy/learner-e/RUNLOG.md (entry format: "## <date> · E<n> · <what> · done|question",
  then Branch, What, Checks, Next, Needs from Fred). Commit the folder:
  "docs(academy): slice E brief, contract and build prompt".
- Baseline: the latest ci-ok result on main (gh run list --branch main -L 1). Record it.

E1 · BACKEND (apps/api, ADR)
- Write ADR-0024 exactly as contract §1, plus the amendment line on ADR-0017 and the README index.
- The migration (contract §2) with the database-change skill: prisma migrate dev --create-only, then review and
  hand-edit the SQL. Confirm that the widened CHECKs accept every existing value, and say why in the RUNLOG.
- The endpoints in contract §3, DTOs first, then the services, keeping domain rules pure in domain/study.ts
  (ranges, presets, weekStartInZone, window overlap check, finish-outcome rule). Controllers stay transport-only.
- Contract §4: self-export sections, staff export exclusion, tripwire keys, erasure.
- Tests:
  - unit: ranges and presets; finish outcome (running, paused, under 60 s, already done); weekStartInZone (the
    three cases in §3); window validation (overlap, under 15 min, more than 21, "24:00", crossing midnight
    refused).
  - e2e per new route: 401 without a session; another user's resource is 404; happy path; validation 422s;
    idempotency where stated.
  - e2e specials: password change revokes other sessions and keeps the current one, rejects a policy-breaking
    password, refuses mfa_account with 409, and is throttled; the old focus value 25 and a new value 37 both
    work; 121 is refused by the API AND by the database (insert through $executeRaw in the test to prove the
    CHECK); erasure leaves no profile or window rows; the staff people detail and export contain none of the
    new keys; the learner feedback list never contains staff_note.
- While developing run only the e2e specs you touch (npx vitest run --config ./vitest.config.e2e.ts <file>).
- Run EXPLAIN (ANALYZE, BUFFERS) for the windows read and the feedback list on seeded data; note the plans.
- Commits: feat(api): ..., test(api): ..., docs(adr): ...  RUNLOG "E1 · backend · done".

E2 · PROFILE AND STUDY TIME (apps/web)
- /learn/profile with the five sections and summary card from contract §5; avatar menu and sidebar footer entry.
- Timer and plan: presets plus custom length; "I'm done" with confirm; the under-one-minute message.
- Onboarding uses the same duration control.
- Dashboard "next study window" line; null weekly target handled everywhere ("3 sessions this week").
- Update features/study/types.ts from the contract. Server Components by default; client components only for
  forms, the timer and the windows editor. Reuse the learner app's existing inputs, buttons and cards; no
  new UI library.
- Every form: labels, inline errors from the 422 field map, a saving state, a saved confirmation in an
  aria-live region, and keyboard-only use.
- Commits: feat(web): ...  RUNLOG "E2 · frontend · done".

E3 · PORTFOLIO AND DATA (apps/web)
- The Portfolio nav item (and the "More" sheet on compact if the bottom nav would exceed five items).
- Portfolio page states (empty, private, public, hidden), Copy link with live announcement, Preview, the
  hidden notice. The public URL comes from the API response (public_url); never build it in the client.
- "Download my data" on the profile page; handle 401, 429 and network errors.
- Commits and RUNLOG "E3 · done".

E4 · UI AUDIT AND FIXES (apps/web)
- Contract §6. First the screenshots and the findings table in RUNLOG (include every UI-NOTES.md item).
  Commit the RUNLOG table before fixing.
- Fix in small commits, one problem class per commit (for example "fix(web): one card style across learner
  pages", "fix(web): no horizontal scroll at 360 on the map"). Re-take the screenshots and mark each finding
  fixed or explain why not.
- Prove (site) is untouched: homepage screenshots at 390 and 1440 before and after, identical.
- RUNLOG "E4 · done" with counts (found, fixed, deferred and why).

E5 · FEEDBACK STATUS (apps/web)
- The "Your feedback" list in Portfolio and data, with status pills and dates and an empty state. RUNLOG
  "E5 · done".

E6-E8 · JOURNEY, GUIDED SESSIONS, FAST NAV (second PR)
- After PR 1 (E1-E5) is open: git switch -c feat/academy-learner-journey from feat/academy-learner-e.
- Contract section 7, in order: E8 speed fixes first (loading.tsx, parallel or single shell call, region
  check, measurements), then E6 onboarding, E7 session flow (stepper locks, server step completion, Check
  yourself restyle, Start my own session, lesson unlocking enforced by the API), then the E8 navigation
  regrouping and journey.md.
- The study_sessions step columns are part of the E1 migration (additive); if PR 1's migration is already
  committed, add a second additive migration instead.
- Open PR 2 with --base feat/academy-learner-e. Its body lists Fred's eight observations and, for each, what
  changed and how to see it.

CHECKS (only scripts that exist; check the manifests)
- TESTS RUN ON GITHUB CI ONLY (Fred's rule): locally run only typecheck and lint, and the local database only for
  prisma migrate dev --create-only. No local unit, e2e, Playwright or builds, including the screenshots in E4:
  take them in a CI job that uploads them as an artifact, and read them with gh run download.
  Push early; read runs with gh run view --log-failed; fix until ci-ok is green.
- apps/web: typecheck, lint, build.
- Playwright for the learner app (apps/web/e2e; set it up if missing, see rule 6 in the build prompt):
  profile save and reload; windows add, overlap error, save; custom focus 37 min start and "I'm done";
  portfolio empty, public with copy and preview, hidden; download my data; feedback list.
- axe on profile, portfolio, study and dashboard at 390 and 1440.
- A no-horizontal-scroll assertion (document.scrollingElement.scrollWidth <= innerWidth) on every learner page
  at 360.
- If a check fails: fix it, rerun what failed, then the full suite once more. Never report a check you did not
  run and see pass.

PULL REQUEST
- Attribution check, which must print nothing:
    git log main..HEAD --format='%an <%ae>%n%B' | grep -iE 'co-authored-by|generated with|claude\.ai|anthropic|noreply@'
  If it prints anything, STOP with a question. Do not rewrite history.
- git push -u origin feat/academy-learner-e
- PR body in a temp file: what it delivers per part, endpoints, the migration SQL summarised (and why the
  widened CHECKs are safe for existing rows), screens (attach no images; list the screenshot folder), the
  E4 findings counts, checks with real results, what you could not verify, risks, and "After merging: apply
  the migration to production". No attribution lines.
  gh pr create --base main --head feat/academy-learner-e --title "Academy slice E: learner profile, study time,
  portfolio sharing, UI consistency" --body-file <file>
- gh pr view <n> --json body -q .body | grep -ciE 'generated with|claude\.ai|co-authored' must print 0;
  otherwise gh pr edit <n> --body-file <file> and check again.
- Final RUNLOG entry with the PR number; commit and push it. Then stop.

GIT RULES
Allowed: commits on feat/academy-learner-e, pushing it, opening and editing this one PR. Never push main, merge,
force-push, rewrite history or touch other branches. Conventional commit messages. If the commit-msg hook
rejects a message, rewrite the message.

STOP (write a RUNLOG "question" entry, commit it, stop) ONLY IF
- a change would alter an existing column, constraint or index beyond contract §2, or change session, cookie,
  CSRF, CORS or step-up behaviour;
- you need a dependency beyond rule 6, a new service or new infrastructure;
- a fix in E4 would change a (site) page or the meaning of an existing token;
- the contract, the ADRs and the code disagree in a way the contract does not settle;
- the same test fails twice for a reason you cannot explain;
- the attribution check prints anything;
- anything would need production access or a destructive command.

FINAL REPORT
Both PR links, endpoints, the migration, screens, E4 counts, checks with real results, what you could not verify,
risks, and what Fred must do after merging.
```

---

## 3. Fred: reviewing the PR

1. **Read the PR body.** Check the results, the migration summary, the E4 counts and the risks.
2. **Files tab, migration.** Under `apps/api/prisma/migrations/` you should see:
   - `CREATE TABLE academy.learner_profiles`;
   - `CREATE TABLE academy.study_windows`;
   - an index;
   - three `DROP CONSTRAINT` + `ADD CONSTRAINT` pairs on `learner_preferences`, with wider numbers;
   - one `ALTER COLUMN weekly_session_target DROP NOT NULL`.

   Nothing else drops anything.
3. **Attribution.** Run the same three `gh` checks as the Academy admin build (§3.3).
4. **Try it.** Use the Vercel preview of the web app with a learner account:
   - set a 37-minute focus and press "I'm done" early;
   - add study windows;
   - open Portfolio;
   - download your data;
   - look at the dashboard on your phone.
5. **Merge** with "Create a merge commit".
6. **Apply the migration to production** the usual way:
   ```zsh
   cd ~/Dev/Projects/Personal/frixel-labs && git switch main && git pull --ff-only
   cd apps/api
   read -s "DATABASE_URL?Neon URL: " && export DATABASE_URL
   npm run db:migrate:status && npm run db:migrate:deploy
   unset DATABASE_URL
   ```
   Until you do, the new profile and study-window routes fail on production.

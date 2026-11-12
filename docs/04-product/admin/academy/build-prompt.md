# Build prompt: Academy management in Frixel Admin

One Claude Code session, auto mode, in the main `frixel-labs` checkout. It builds four slices in order (A → B → C → D). For each slice it does the **backend part**, then the **frontend part**, runs the full checks, pushes the slice branch and opens **one PR**. Then it starts the next slice on top of it. Fred's only jobs: review and merge the PRs, and confirm that no commit or PR carries co-author or AI attribution.

Read with: [`README.md`](README.md) (brief and decisions), [`api-contract.md`](api-contract.md) (binding), [`RUNLOG.md`](RUNLOG.md) (progress log).

---

## 0. Fred: once, before launching (about 10 minutes)

1. **GitHub secret for CI publishing.** Repo → Settings → Secrets and variables → Actions → New repository secret: name `NEON_DATABASE_URL`, value = the production Neon connection string. The pull-request dry run doesn't need it.
2. **Merge settings.** Repo → Settings → General → Pull Requests:
   - turn on **Allow merge commits**;
   - turn on **Automatically delete head branches**.

   The PRs are stacked (B is based on A, and so on). When you merge A with a merge commit and its branch is deleted, GitHub retargets B to `main` on its own. **Don't squash or rebase-merge these PRs**: that breaks the stack.
3. **No attribution, three checks:**
   ```zsh
   cat ~/.claude/settings.json            # must contain  "attribution": { "commit": "", "pr": "" }
   ls -l "$(git -C ~/Dev/Projects/Personal/frixel-labs rev-parse --git-path hooks)/commit-msg"   # the hook from v2 setup must exist
   git -C ~/Dev/Projects/Personal/frixel-labs config user.email   # nyangaufredrick443@gmail.com
   ```
   If the hook is missing, re-create it with the v2 build prompt §0 loop.
4. **Local database.** `docker compose up -d` in the repo, and a local `apps/api/.env` as for v2. Never production values.
5. **Clean start.** In `frixel-labs`: `git status` must be clean. Commit or stash any website work first. Then `git switch main && git pull --ff-only`.
6. **Launch.** Run `claude` in `~/Dev/Projects/Personal/frixel-labs`, switch to auto mode, and paste the block in §2.

**If Claude stops because the Pro usage limit was reached:** wait for the reset time it shows, then type:
```text
Continue the Academy management build. Read docs/04-product/admin/academy/RUNLOG.md and git log -5, then resume exactly where it stopped.
```

---

## 1. Rules for this run

1. **Contract first.** `api-contract.md` is binding. A needed change goes into that file in the same commit, with a RUNLOG entry.
2. **One slice = one branch = one PR.** Slice A branches from `main`; B from A; C from B; D from C. Backend commits first, then frontend commits, all on the slice branch.
3. **Stay in scope:** `apps/api/**`, `apps/admin/**`, `.github/workflows/academy-content.yml`, `docs/02-adr/**`, `docs/04-product/admin/academy/**`. Never `apps/web/**`, never `content/**`.
4. **ADR-0017 is absolute.** No staff route reads journal, study sessions, focus blocks, method trials, review items, twigs, lesson notes, preferences, setup progress, decision records, AI-use disclosures or reflections. The single exceptions: the erasure endpoint, which deletes them without reading them, and the learner's own self-export.
5. **Deny by default, audit every write, mask every email** (full emails only through the existing reveal endpoints and the opt-in CSV column).
6. **No new dependencies.** No production access: CI reaches production only through the secret, and only after Fred merges. No destructive commands.
7. **History is yours, not Claude's.** No `Co-Authored-By:` trailer, no "Generated with" line, no claude.ai link, no AI attribution in any commit message or PR body. Never `--author`, never edit git config, never `--no-verify`.
8. **Auto mode means no pauses between parts or slices.** Stop only for the STOP conditions.

---

## 2. The prompt (paste into Claude Code, auto mode)

```text
ROLE
You are the engineer building "Academy management in Frixel Admin" in the frixel-labs monorepo
(~/Dev/Projects/Personal/frixel-labs). Stack: NestJS + Prisma + PostgreSQL in apps/api, Next.js 16 App Router +
React 19 + Tailwind v4 in apps/admin. You work ALONE, in AUTO MODE, in this one checkout. You build four slices
in order, A -> B -> C -> D. For each slice: backend part, then frontend part, then full checks, then push the
slice branch and open ONE pull request, then start the next slice. Do not wait for approval between parts or
slices. Stop only for the STOP conditions at the end. Fred has approved this plan, the decisions in
README.md, the pushes and PRs described below, and the CI workflow. That approval covers what AGENTS.md
§10 and CLAUDE.md ask you to confirm. Nothing beyond it.

READ FIRST, IN ORDER
1. AGENTS.md, CLAUDE.md, .claude/rules/*, .claude/skills/* (plan-feature, database-change, implement-feature,
   review-change). Follow them.
2. docs/04-product/admin/academy/README.md (brief, decisions), api-contract.md (BINDING), RUNLOG.md.
3. ADRs 0012, 0013, 0017, 0018, 0019, 0020, 0021. docs/04-product/admin/v2/README.md and its api-contract.md
   for conventions already in place.
4. Code: apps/api/src/modules/{academy,admin,identity,platform} (especially publish.service.ts,
   cli/commands/academy.commands.ts, pilot-metrics.service.ts, outcomes.service.ts, learner-admin.service.ts,
   products.config.ts, identity/domain/permissions.ts, platform/services/audit.service.ts, core/pagination,
   core/search), prisma/schema/*.prisma and recent migrations, test/e2e/* (admin-*.e2e-spec.ts),
   apps/admin/src (components/ui primitives, console-shell, lib/api.ts, lib/types.ts, existing academy pages,
   e2e/*), apps/admin/README.md.
5. node_modules/next/dist/docs/ for the installed Next.js version before changing apps/admin.
If RUNLOG.md shows work already done, RESUME from its last entry. Never redo a finished part.

STEP 0 (only if RUNLOG.md shows no slice started)
- git status must be clean (untracked files under docs/04-product/admin/academy/ are expected). If anything else
  is uncommitted, STOP and write a RUNLOG question.
- git switch main && git pull --ff-only && git switch -c feat/academy-admin-a
- Commit the docs/04-product/admin/academy/ folder: "docs(admin): Academy management brief, contract and build prompt".
- Baseline, once: npm -w @frixel/api run typecheck, lint, test; npm -w @frixel/admin run typecheck, lint, build.
  Record the results in RUNLOG.md.

FOR EVERY SLICE, IN THIS ORDER
1. BACKEND PART (apps/api, ADRs, CI)
   - Use the database-change skill for schema work: prisma migrate dev --create-only, read and review the
     generated SQL, add CHECK constraints by hand where the contract states them, forward-only, additive only.
   - Every route: @RequirePermissions(...) per the contract, behind SessionGuard + PermissionsGuard. Add new
     permissions to PERMISSIONS and ROLE_PERMISSIONS exactly as the contract's table says, and update the
     permission unit tests. Add the slice's nav items to products.config.ts with their permissions.
   - Admin reads Academy and Identity data only through those modules' index.ts exports. platform imports no
     other module.
   - Every mutation: AuditService.record(tx, ...) in the same transaction. No emails, tokens or free text beyond
     what the contract allows in before/after.
   - New queries: run EXPLAIN (ANALYZE, BUFFERS) on the local database. Add an index (additive migration) only
     when the plan shows a sequential scan on a table that will grow. Note the finding in RUNLOG.
   - Tests: unit tests for pure logic; e2e tests per route for 401 (no session), 403 (learner), 403 (instructor
     where the permission is admin-only), the happy path, validation errors, 404s, and audit rows written (and
     rolled back when the change fails). Extend the deny-by-default controller walk and the ADR-0017 exclusion
     test to every new route. Extend the masking walk so no new response leaks a seeded full email.
   - While developing, run only the e2e specs you touch: npx vitest run --config ./vitest.config.e2e.ts <file>
     from apps/api. Commit in small steps: feat(api): ..., test(api): ..., docs(adr): ...
   - Write a RUNLOG entry "slice X · backend · done".
2. FRONTEND PART (apps/admin)
   - Build the slice's screens from the existing seven primitives (DataTable, DetailPage, EntityDrawer,
     ConfirmDialog, EmptyState, StatTile, StatusPill), the existing tokens and the v2 URL style. Server
     Components by default; client components only for tables, drawers, dialogs and forms. No new UI library,
     no charts library: inline SVG for any bars. Add the types to lib/types.ts from the contract.
   - Navigation comes from the registry only; never hard-code nav.
   - Handle 401 (sign-in / mfa_required / step_up_required), 403, 404 and 409 explicitly. Loading, empty, error
     and "no results" states on every new page. Masked emails only.
   - Accessibility: WCAG 2.2 AA, labels on every field, the lime focus ring, targets >= 24 px, keyboard paths.
   - Playwright: extend apps/admin/e2e for every new page (admin and instructor views, the main action, axe at
     1440 and 390 widths). Take screenshots of each new page at 1440 and 390 into a gitignored folder, open them,
     and fix anything that looks broken or inconsistent with existing pages.
   - Commit in small steps: feat(admin): ..., test(admin): ...
   - Write a RUNLOG entry "slice X · frontend · done".
3. FULL CHECKS (only scripts that exist in the manifests; check them first)
   - apps/api: npm -w @frixel/api run typecheck, lint, test, test:e2e (local *_test database). The full e2e run
     takes about an hour; run it once per slice, here.
   - apps/admin: npm -w @frixel/admin run typecheck, lint, build, e2e (needs the local API running as
     apps/admin/README.md describes, with AUTH_THROTTLE_LIMIT=1000 for the local run).
   - If a check fails: fix it and rerun only what failed, then the full suite once more. Never report a check as
     passing unless you ran it and saw it pass.
4. PULL REQUEST
   - Before pushing, verify that no commit on the slice carries attribution:
       git log <base>..HEAD --format='%an <%ae>%n%B' | grep -iE 'co-authored-by|generated with|claude\.ai|anthropic|noreply@'
     It must print nothing (the author line must be Fred's identity). If it prints anything, STOP and write a
     RUNLOG question. Do not rewrite history.
   - git push -u origin feat/academy-admin-X
   - Write the PR body to a temporary file: what the slice delivers, endpoints, migrations (SQL summarised),
     screens, checks run with real results, what you could not verify, risks. No attribution lines.
     gh pr create --base <main for A; the previous slice branch for B, C, D> --head feat/academy-admin-X
       --title "Academy admin <X>: <short title>" --body-file <file>
   - Then check: gh pr view <n> --json body -q .body | grep -ciE 'generated with|claude\.ai|co-authored'
     must print 0. If it doesn't, run gh pr edit <n> --body-file <file> and check again.
   - RUNLOG entry "slice X · pr · done" with the PR number. Commit the RUNLOG update on the slice branch and push.
5. NEXT SLICE: git switch -c feat/academy-admin-<next> from the current slice branch, and continue.

SLICE A: catalogue, enrolments, content publishing (contract "Slice A")
Backend:
- Write docs/02-adr/0022-academy-management-in-admin.md (Accepted, Fred 2026-11-12): CI publishing (amends
  ADR-0013: authoring stays in Git; publishing moves from a laptop to CI; publish runs are recorded), the new
  permissions (amends ADR-0019), portfolio hide (C), staff export vs learner self-export (amends ADR-0017's
  "never exported" wording to "never readable or exported by staff; the owner may download it"), erasure (D),
  and email paused. Add an "Amended by ADR-0022" line to ADR-0013, ADR-0017 and ADR-0019. Update the ADR
  README index.
- The publish_runs migration; publish-content records runs as the contract says (trigger and actor from the
  environment; a dry run must still work without a database).
- GET /admin/academy/courses, /courses/:slug, /courses/:slug/enrolments, /publish-runs, /content-status.
- .github/workflows/academy-content.yml as the contract says. Validate the YAML. The PR's own CI run of the
  dry-run job is the test; describe it in the PR.
Frontend:
- /academy/courses (paths and courses table; status and review pills; live version and Git short sha),
  /academy/courses/[slug] (DetailPage: Modules & lessons tab, Enrolments tab with grant and revoke through the
  existing access endpoint, Versions tab), /academy/content (last succeeded publish, a warning banner when
  the latest run failed or is stuck, the publish history table).

SLICE B: learning signals (contract "Slice B")
Backend: the two insights endpoints and the learner-detail extension. Sources limited to lesson_progress,
progress_events and assessment_attempts. Tests assert that no private model is touched.
Frontend: /academy/learning: a course picker and date range in the URL; a per-lesson table with inline-SVG
bars for completion and pass rate; a "Most-missed questions" table. No per-learner drill-down from this page.
Learner detail: add a "Progress" tab (lesson by lesson) and an "Attempts" tab. The ADR-0017 privacy panel stays.

SLICE C: feedback, portfolios, capstones, outcomes (contract "Slice C")
Backend: the two additive migrations; the feedback list and triage; the portfolio list and hide/unhide (the
public portfolio route returns 404 when hidden; GET /academy/me/portfolio exposes `hidden`); the capstones
endpoints; outcomes-preview reusing outcomes.service.ts.
Frontend: /academy/feedback (status tabs, triage drawer with a note); /academy/portfolios (public and hidden
tabs, "Hide for review" as ConfirmDialog level 2 with reason, Unhide the same way, link to the public page);
/academy/capstones (definitions with stage counts; a project list per capstone linking to Submissions); an
"Outcomes" tab on /academy showing the preview and how many figures are suppressed.

SLICE D: people, data rights, export (contract "Slice D")
Backend: GET /admin/people and /admin/people/:id; POST /admin/people/:id/export; POST /admin/people/:id/erase
(step-up through the existing step-up mechanism, a reason, confirm_email; 409 for staff and for the caller);
GET /api/v1/academy/me/export for the learner; GET /admin/access-requests/export (CSV). The erasure e2e test
seeds a learner with rows in EVERY private table and asserts they are all gone, the user is anonymised,
sessions are revoked, and aggregates still count the learner's progress.
Frontend: /people (platform area; search, role and status filters) and /people/[id] (DetailPage with an
"Export data" action that downloads the JSON, and a Danger zone "Erase personal data" as ConfirmDialog level 3:
reason, type the email, authenticator code); an "Export CSV" toolbar action on /academy/requests with an
"Include full emails" checkbox, off by default, admin only. Remove nothing the CLI still needs.
After D's PR: write a final RUNLOG entry with a summary of all four PRs, then stop.

GIT RULES
- Branches: feat/academy-admin-a, -b, -c, -d, stacked as described. Conventional commit messages.
- Allowed: commits, pushing these four branches, opening these four PRs, editing their bodies. Nothing else:
  never push main, never merge, never force-push, never rewrite history, never touch other branches.
- No Co-Authored-By trailer, no "Generated with" line, no claude.ai link, no AI attribution, in any commit or
  PR. Never pass --author, never change git config, never use --no-verify. If the commit-msg hook rejects a
  message, rewrite the message.

STOP: write a RUNLOG "question" entry, commit it, then stop working, ONLY IF
- a change would alter or drop an existing column, constraint or index, or change session, cookie, CSRF, CORS
  or step-up behaviour;
- you need a new dependency, a new service or infrastructure beyond the one workflow file;
- the contract, the ADRs and the code disagree in a way the contract does not settle;
- the same test fails twice for a reason you cannot explain;
- the attribution check on commits prints anything;
- anything would need production access or a destructive command.

FINAL REPORT (last message and last RUNLOG entry)
The four PR numbers and links, endpoints, migrations, screens, checks with real results, what you could not
verify, risks, and anything Fred must do after merging (for example: confirm the first CI publish run on main
succeeded).
```

---

## 3. Fred: reviewing each PR

Order: A, then B, C, D. Each targets the one before it until that one is merged.

1. **Read the PR body.** Checks with results, migrations, risks.
2. **Look at the Files tab.** Migrations under `apps/api/prisma/migrations/` should only add things (`CREATE TABLE`, `ADD COLUMN`, `CREATE INDEX`), never `DROP`.
3. **Attribution check:**
   ```zsh
   N=<pr number>
   gh pr view $N -R fredricknyangau/frixel-labs --json body -q .body | grep -ciE 'generated with|co-authored|claude\.ai'   # 0
   gh pr view $N -R fredricknyangau/frixel-labs --json commits \
     -q '.commits[] | .authors[].email + " | " + .messageHeadline'                                              # only your email
   gh pr view $N -R fredricknyangau/frixel-labs --json commits -q '.commits[].messageBody' | grep -ciE 'co-authored|generated with'   # 0
   ```
4. **Merge with "Create a merge commit"**, then delete the branch, which GitHub does automatically with the setting from §0.
5. **After merging A:** open the repo's **Actions** tab and check that the `academy-content` run on `main` succeeded. That's the first CI publish to production. Then open the admin's Content page; it should show that run.

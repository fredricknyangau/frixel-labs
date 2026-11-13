# Build prompt: admin parity

One Claude Code session, auto mode, in the main `frixel-labs` checkout. It opens two PRs against `main`:

- **G1** `feat/admin-parity`: P1 and P2.
- **G2** `fix/admin-defects`: P3. Skip it if that branch already exists on origin.

Read with [`README.md`](README.md), which is binding.

## 0. Fred: before launching

1. Merge #18, then #20, then #19, each with **Create a merge commit**. When `RUNLOG.md` conflicts, use **Resolve conflicts** and keep every entry.
2. Apply the migrations to production the usual way:
   ```zsh
   cd ~/Dev/Projects/Personal/frixel-labs && git switch main && git pull --ff-only
   cd apps/api
   read -s "DATABASE_URL?Neon URL: " && export DATABASE_URL
   npm run db:migrate:status && npm run db:migrate:deploy && npm run db:migrate:status
   unset DATABASE_URL
   ```
   The first status should show 3 pending; the last should say up to date.
3. In the repo, run `claude`, switch to auto mode, and paste §1.

## 1. The prompt

```text
ROLE
You are the engineer building "Admin parity" in the frixel-labs monorepo (~/Dev/Projects/Personal/frixel-labs):
everything needed to manage the Academy and the rest of Frixel Labs must be doable from the admin console, not
the operator CLI. Work ALONE, in AUTO MODE. Deliver two PRs against main: G1 feat/admin-parity (README P1 + P2)
and G2 fix/admin-defects (README P3; skip if origin/fix/admin-defects exists). Do not wait between them. Stop
only for the STOP conditions. Fred approved docs/04-product/admin/ops/README.md, these branches, pushes and PRs;
that covers what AGENTS.md §10 and CLAUDE.md ask you to confirm, nothing beyond it.

READ FIRST
1. AGENTS.md, CLAUDE.md, .claude/rules/*, .claude/skills/*.
2. docs/04-product/admin/ops/README.md (BINDING), RUNLOG.md if present (then RESUME from its last entry).
3. ADRs 0019, 0020, 0021, 0022. docs/04-product/admin/academy/RUNLOG.md (including the P1-P5 entry).
4. apps/api/src/cli/** (every command and the services each calls), apps/api/src/modules/{admin,identity,academy,
   platform}, products.config.ts, identity/domain/permissions.ts, apps/admin/src (shell, primitives, Team,
   Submissions, Capstones, lib/api.ts, e2e/*), .github/workflows/academy-content.yml, apps/api/README.md.
5. node_modules/next/dist/docs/ before changing apps/admin.

STEP 0 (only if RUNLOG.md does not exist)
- Check yourself: git status clean apart from docs/04-product/admin/ops/; git config user.email set; the
  commit-msg hook exists in "$(git rev-parse --git-path hooks)"; ~/.claude/settings.json has empty commit and pr
  attribution; the local database is up (docker compose up -d if not; never print apps/api/.env). If any check
  fails, STOP with a question.
- git fetch origin && git switch main && git pull --ff-only && git switch -c feat/admin-parity
- Create docs/04-product/admin/ops/RUNLOG.md (same entry format as the Academy admin RUNLOG), commit the folder:
  "docs(admin): admin parity brief and build prompt".
- Baseline: api typecheck, lint, test; admin typecheck, lint, build. Record results.

G1 (P1 + P2)
- P1: write the parity table in RUNLOG first and commit it.
- P2: close each gap. Endpoints behind SessionGuard + PermissionsGuard with @RequirePermissions, audit in the
  same transaction, emails masked, reuse the CLI's services (never duplicate rules). Screens from the seven
  primitives, nav from the registry only.
- Tests: e2e per new route (401, 403 learner, 403 instructor where admin-only, step-up required where stated,
  happy path, validation, 404, 409, audit row written and rolled back on failure, secrets/codes absent from audit
  rows and logs). Playwright for each new action with axe at 1440 and 390.
- Mark dev-only commands in apps/api/README.md and the CLI help text.
- While developing, run only the e2e specs you touched. Before the PR: api typecheck, lint, test; admin typecheck,
  lint, build. The full API e2e and admin e2e suites run on GitHub (ci.yml): read the PR's CI result with `gh pr checks`
  and fix until green, instead of running hour-long suites locally.

G2 (P3)
- Fix P1-P5 in apps/admin (registry config in apps/api only if needed). The legacy Playwright tests that failed
  because of them must pass. Full admin e2e plus api typecheck and lint, then the PR.

FOR EVERY PR
- git log main..HEAD --format='%an <%ae>%n%B' | grep -iE 'co-authored-by|generated with|claude\.ai|anthropic|noreply@'
  must print nothing; if it does, STOP (do not rewrite history).
- Push; gh pr create --base main --body-file <file> (delivers, endpoints, screens, the parity table, checks with
  real results, what you could not verify, risks; no attribution lines).
- gh pr view <n> --json body -q .body | grep -ciE 'generated with|claude\.ai|co-authored' must print 0.
- RUNLOG entry with the PR number; commit and push.

GIT RULES
Commits on these two branches, pushing them, opening and editing these PRs. Never push main, merge, force-push,
rewrite history or touch other branches. No --author, no git config edits, no --no-verify.

STOP (RUNLOG question, commit, stop) ONLY IF
- a gap needs a new table or a change to an existing column, constraint or index, or would change session,
  cookie, CSRF, CORS or step-up behaviour;
- you need a new dependency;
- the contract, the ADRs and the code disagree in a way the contract does not settle;
- the same test fails twice for a reason you cannot explain;
- the attribution check prints anything;
- anything would need production access or a destructive command.

FINAL REPORT
PR links, the parity table, what each PR delivers, checks with real results, what you could not verify, risks.
```

## 2. Fred: after the PRs

Review and merge G1 and G2 with **Create a merge commit**. Neither adds a migration. Then start slice E.

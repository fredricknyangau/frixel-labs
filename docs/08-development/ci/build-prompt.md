# Faster tests and CI on GitHub: brief, contract and build prompt

**Status:** Approved for build by Fred, 2026-11-13
**Branch:** `chore/ci-and-test-speed`, one PR against `main`
**Runs:** after PR #21 is merged, before slice E (slice E's checks then run on GitHub, not on the laptop)

## Problem

- **The API e2e suite takes an hour or more on Fred's laptop:** 26 files and about 312 tests, which is about 11 seconds a test. That's far too slow.
- **No CI runs tests.** The only workflow is `academy-content.yml`. Checks run only when an agent runs them locally, so long runs block the laptop and get cut short.

### What the current setup shows (read from the code)

- **No parallelism.** `vitest.config.e2e.ts` has `fileParallelism: false` because every file shares the single `frixel_academy_test` database.
- **Every test empties the database.** `resetDatabase()` TRUNCATEs every table in `identity` and `academy`.
- **Each file boots the whole `AppModule`.**
- **Heavy helpers.** Helpers such as `createStaff` do a real password hash, a login and a full MFA enrolment per staff user. Password hashing at production cost is likely the largest single cost.
- **A fresh-database migration check.** `migrations.e2e-spec.ts` creates a fresh database and applies all migrations to it.
- **Admin Playwright is single-threaded** (`workers: 1`) and needs a running API and admin.

## Contract (binding)

### T1: measure before changing

- Run the API e2e suite once with per-file timings, and record the slowest 10 files and the slowest 20 tests in `docs/08-development/test-speed.md`:
  ```zsh
  npx vitest run --config ./vitest.config.e2e.ts --reporter=verbose --reporter=json --outputFile=<gitignored>
  ```
- **Profile where the time goes**, in a few representative tests:
  - per-test TRUNCATE;
  - app boot per file;
  - password hashing;
  - TOTP enrolment;
  - the migration check.
- **Target:** the full API e2e suite runs in **under 15 minutes on the laptop**, and **under 10 minutes on GitHub** (wall clock).

### T2: make the API e2e suite fast, without weakening it

Apply in order of measured impact.

1. **One database per worker.**
   - `global-setup.ts` migrates `frixel_academy_test` once, as today. It then creates one copy per worker with `CREATE DATABASE frixel_academy_test_w<N> TEMPLATE frixel_academy_test`, and drops them at teardown.
   - Each worker sets its own `DATABASE_URL` from the worker id, and `assertIsTestDatabase` still applies (names end in `_test`).
   - Turn `fileParallelism` on, with `maxWorkers` defaulting to the number of CPUs minus one, capped at 4. It's overridable by an environment variable.
   - Specs that need a database to themselves (`migrations`, `auth-throttle`, anything relying on global counts) either keep working per worker or move to a separate serial project in the config.
2. **Cheaper password hashing in tests only.**
   - If the password service's cost is the bottleneck, read a cost setting that config validation accepts **only when `NODE_ENV === 'test'`**. Any other environment uses today's production cost, and the app refuses to start if a low cost is configured outside test.
   - A unit test proves this refusal.
   - Production behaviour doesn't change.
3. **Cheaper setup.**
   - Where a file creates the same staff or learner fixtures in every test, create them once per file and reset only the tables the tests write to. Keep each test independent of the others' writes.
   - Don't remove any assertion. Don't delete or skip any test.
4. **The migration check** stays in the suite. It runs once, in its own serial project.

Every test that passes today must still pass, with the same count.

### T3: GitHub Actions CI `.github/workflows/ci.yml`

- **Triggers:** `pull_request` and `push` to `main`. `concurrency: ci-${{ github.ref }}`, with `cancel-in-progress: true` for pull requests only. `permissions: contents: read`.
- **A `detect` job** decides which jobs run, using `git diff --name-only` against the base and no third-party filter action. Docs-only changes skip everything except `detect`. A final `ci-ok` job always runs and reports success when every job that ran succeeded, so a later required-check rule only needs the single name `ci-ok`.
- **Jobs:**
  - **`api-static`:** typecheck, lint, unit tests.
  - **`api-e2e`:**
    - a `postgres:16` service with throwaway credentials, plus the test database created the way `apps/api/docker/initdb` does;
    - `TEST_DATABASE_URL` pointing at it;
    - runs `test:e2e`, sharded with `--shard=${{ matrix.shard }}/3` when T2's per-worker databases make that safe; otherwise one job.
  - **`admin-static`:** typecheck, lint, build.
  - **`admin-e2e`:**
    - the Postgres service, `prisma migrate deploy` on it, the API built and started with `AUTH_THROTTLE_LIMIT=1000` and the test MFA key from `test-env.ts`, the admin built and started;
    - `npx playwright install --with-deps chromium` (the existing dependency, no new package), then `npm -w @frixel/admin run e2e`;
    - uploads the Playwright report only on failure.
  - **`web-static`:** typecheck if the script exists, lint, build. Check the real script names in the manifests first.
- **Actions:** only `actions/checkout@v5`, `actions/setup-node@v5` (`node-version-file: .nvmrc`, `cache: npm`) and `actions/upload-artifact@v4`. No other third-party actions. Every job sets `timeout-minutes`.
- **Secrets:** CI needs none. It never reaches production or Neon. All credentials are throwaway values in the workflow.
- **Minutes:** check the repository visibility (`gh repo view --json visibility`).
  - **Public:** say in the PR body that GitHub-hosted minutes are free.
  - **Private:** state the measured minutes per full run, and how many full runs fit in 2,000 minutes a month.

### T4: docs

- `docs/08-development/test-speed.md`: before and after timings, what changed and why.
- `apps/api/README.md`: how to run e2e in parallel locally, and how to run one file.
- The agents' build prompts keep telling agents to run targeted specs while developing. The full suites now run in CI, and agents read the CI result instead of running hour-long suites locally.

### STOP

Stop if:

- a change would alter production behaviour, auth or security settings outside `NODE_ENV=test`;
- a test can only be made fast by deleting or weakening assertions;
- a new dependency is needed;
- the same test fails twice for an unexplained reason;
- anything would touch production.

---

## Fred: steps

1. **Before launching:** merge #21. Then run `claude` in the repo, switch to auto mode, and paste the prompt below.
2. **After the PR is merged:** go to GitHub → Settings → Branches (or Rules) → add a rule for `main` that requires the status check **ci-ok**. From then on, a PR can't be merged until GitHub's tests pass, and you don't run long suites on your laptop.

## The prompt (paste into Claude Code, auto mode)

```text
ROLE
You are the engineer making the Frixel Labs test suites fast and running them on GitHub Actions, in the
frixel-labs monorepo (~/Dev/Projects/Personal/frixel-labs). Work ALONE in AUTO MODE on ONE branch,
chore/ci-and-test-speed, and open ONE PR against main. Stop only for the STOP conditions. Fred approved the
contract in docs/08-development/ci/build-prompt.md, this branch, the push and the PR; that covers what
AGENTS.md §10 and CLAUDE.md ask you to confirm, nothing beyond it.

READ FIRST
1. AGENTS.md, CLAUDE.md, .claude/rules/*, .claude/skills/*.
2. docs/08-development/ci/build-prompt.md (the contract: T1-T4, STOP). docs/08-development/ci/RUNLOG.md if it
   exists (then RESUME from its last entry).
3. apps/api: package.json, vitest.config.ts, vitest.config.e2e.ts, test/global-setup.ts, test/support/*,
   every test/e2e spec's setup hooks, src/modules/identity/services/password.service.ts and the config
   validation (core/config), docker/initdb/*. apps/admin: package.json, playwright.config.ts, e2e/* setup,
   README.md. apps/web/package.json. .github/workflows/academy-content.yml (style), .nvmrc, docker-compose.yml.

STEP 0 (only if RUNLOG.md does not exist)
- Check yourself: git status clean apart from docs/08-development/ci/ (docs/04-product/academy/learner-e/ may
  show as modified: leave it, never stage it); git config user.email set; the commit-msg hook exists in
  "$(git rev-parse --git-path hooks)"; ~/.claude/settings.json has empty commit and pr attribution; the local
  database is up (docker compose up -d if not; never print apps/api/.env). If a check fails, STOP with a question.
- git fetch origin && git switch main && git pull --ff-only && git switch -c chore/ci-and-test-speed
- Create docs/08-development/ci/RUNLOG.md and commit the folder: "docs(dev): CI and test-speed brief".

WORK
- T1: measure and record. Commit the measurements before changing code.
- T2: apply the changes in order of measured impact; after each, rerun the suite (now fast enough to run
  fully) and record the new time and the test count, which must not drop.
- T3: the workflow. Validate the YAML. Push the branch early, so the PR's own CI run is the real test of the
  workflow; read its results with gh run view and fix until green.
- T4: docs.
- Commits: perf(api-test): ..., ci: ..., docs(dev): ...

CHECKS
api typecheck, lint, test, test:e2e (full, now fast) locally; the PR's CI run green on every job; admin and web
static checks. Never report a check you did not see pass.

PULL REQUEST
- git log main..HEAD --format='%an <%ae>%n%B' | grep -iE 'co-authored-by|generated with|claude\.ai|anthropic|noreply@'
  must print nothing; if it does, STOP (do not rewrite history).
- PR body: before/after timings (laptop and CI), what changed, test counts before and after (equal), the
  minutes per CI run and the monthly budget, the ci-ok required-check instruction for Fred, risks. No
  attribution lines. gh pr view <n> --json body -q .body | grep -ciE 'generated with|claude\.ai|co-authored'
  must print 0.
- RUNLOG entry with the PR number; commit and push.

GIT RULES
Commits on chore/ci-and-test-speed, pushing it, opening and editing this PR. Never push main, merge,
force-push, rewrite history or touch other branches. No --author, no git config edits, no --no-verify.

STOP (RUNLOG question, commit, stop): the contract's STOP list.

FINAL REPORT
PR link, timings before and after, CI minutes, test counts, risks, Fred's one GitHub setting.
```

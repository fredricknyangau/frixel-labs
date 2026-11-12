# Build prompts: Frixel Admin v2

Two agents build v2 at the same time, each in auto mode, each in its own git worktree:

| Lane | Agent | Owns (may write) | Must not write |
|---|---|---|---|
| **Backend** | Claude Code | `apps/api/**`, `docs/02-adr/**`, `docs/04-product/admin/v2/api-contract.md` (only via a HANDOFF contract-change entry) | `apps/admin/**`, `apps/web/**` |
| **Frontend** | Antigravity | `apps/admin/**` | `apps/api/**`, `apps/web/**`, `docs/02-adr/**`, `api-contract.md` |
| Both | | append-only entries in `docs/04-product/admin/v2/HANDOFF.md` | anything else outside their lane |

Read first: [`README.md`](README.md) (the brief), [`api-contract.md`](api-contract.md), [`prototype/`](prototype/README.md), [ADR-0021](../../../02-adr/0021-admin-area-registry.md).

---

## 0. Setup (Fred, once, about 10 minutes)

PRs #5 to #9 (admin v1) are stacked and unmerged. **Decision (Fred, 2026-11-11): v2 continues on top of the unmerged stack**, from `feat/admin-slice-4`. Merge order at the end: #5 → #9, then `feat/admin-v2-api`, then `feat/admin-v2-ui`.

**No co-authorship in history (Fred, 2026-11-11).** Every v2 commit and PR is authored by Fred's git identity only: no `Co-Authored-By:` trailers, no "Generated with …" lines, no AI attribution in commit messages or PR bodies.

```zsh
cd ~/Dev/Projects/Personal/frixel-labs
git fetch origin
git status   # today's doc changes show here; nothing else should

# Base: the last branch of the unmerged v1 stack
BASE=feat/admin-slice-4
git switch "$BASE" 2>/dev/null || git switch -c "$BASE" --track "origin/$BASE"

# Put today's decisions on a branch both agents start from
git switch -c docs/admin-v2-brief           # from $BASE; carries the uncommitted doc edits across
git add docs/02-adr docs/04-product/admin
git commit -m "docs(admin): accept ADR-0018..0020, add ADR-0021, v2 brief, contract and design"

# One worktree per agent, so they never share a working tree
git worktree add ../frixel-admin-v2-api -b feat/admin-v2-api docs/admin-v2-brief
git worktree add ../frixel-admin-v2-ui  -b feat/admin-v2-ui  docs/admin-v2-brief

# Install in each worktree (npm workspaces live at the repo root)
( cd ../frixel-admin-v2-api && npm ci )
( cd ../frixel-admin-v2-ui  && npm ci )

# Commits are yours only: check the identity git will use in both worktrees
git -C ../frixel-admin-v2-api config user.name;  git -C ../frixel-admin-v2-api config user.email
git -C ../frixel-admin-v2-ui  config user.name;  git -C ../frixel-admin-v2-ui  config user.email

# Turn off Claude Code's commit trailer and PR attribution for you (user scope, not committed)
# Merge this into ~/.claude/settings.json if the file already exists:
#   { "attribution": { "commit": "", "pr": "" } }
# (`includeCoAuthoredBy` is deprecated; `attribution` replaces it.)

# Safety net for both agents: a local hook that rejects any commit carrying a co-author or AI trailer
for wt in ../frixel-admin-v2-api ../frixel-admin-v2-ui; do
  hook="$(git -C "$wt" rev-parse --git-path hooks)/commit-msg"
  mkdir -p "$(dirname "$hook")"
  cat > "$hook" <<'HOOK'
#!/bin/sh
if grep -qiE '^(co-authored-by:|generated with|🤖)|claude\.ai/code|noreply@anthropic\.com' "$1"; then
  echo "commit-msg: co-author / AI attribution lines are not allowed in this repo" >&2
  exit 1
fi
HOOK
  chmod +x "$hook"
done
```
Worktrees share one hooks folder, so the loop installs the same hook twice; that is harmless. The hook is local and never committed.

Local-only environment, never production:
- Copy your **local** `apps/api/.env` into both worktrees (`apps/api/.env`). Give each its own local database, e.g. `frixel_v2_api` (backend) and `frixel_v2_ui` (frontend), in the Postgres from `docker-compose.yml`. Agents must not read or print `.env` (AGENTS.md §7); you set it up.
- The backend agent runs its API on a different port from the frontend's (see each prompt), so both can run at once.

Launch:
- **Claude Code** in `../frixel-admin-v2-api`, switch to **auto mode**, paste §2.
- **Antigravity** opened on `../frixel-admin-v2-ui`, agent-driven mode with terminal auto-execution on, paste §3. Put these on Antigravity's terminal deny list: `git push --force`, `git reset --hard`, `git clean`, `rm -rf`, `prisma migrate reset`, `npm publish`, anything containing `.env`.

When both report done: review the two draft PRs, merge `feat/admin-v2-api` first, then `feat/admin-v2-ui`.

---

## 1. Rules both agents follow

Each paste block repeats these, so an agent has them even if it never opens this file.

1. **Contract first.** `api-contract.md` is the only interface between the lanes. Backend changes it only through a HANDOFF `contract-change` entry written before the code; frontend never changes it.
2. **Stay in your lane.** See the table above. A change you need in the other lane becomes a HANDOFF entry, not an edit.
3. **HANDOFF after every slice.** Append-only, newest at the bottom, with branch, sha and the checks you actually ran.
4. **The API is the authority.** Deny by default; hidden UI is not a control.
5. **ADR-0017.** No staff surface reads or shows journals, study sessions, focus blocks, notes, preferences, method trials or reflections.
6. **Masked by default.** Full emails only from the audited reveal endpoints.
7. **No new dependencies, no production access, no destructive commands, no force-push, no merges into shared branches.**
8. **Auto mode means no pauses between slices.** Stop only for the STOP conditions in your prompt, after writing a HANDOFF `question` entry.
9. **History is not co-authored.** Commit messages and PR bodies carry no `Co-Authored-By:` trailer, no "Generated with …" line and no AI or tool attribution. Never pass `--author`, never change git config, never use `--no-verify` to get past the commit-msg hook.

---

## 2. Backend prompt: Claude Code (auto mode)

```text
ROLE
You are the backend engineer for Frixel Admin v2 in the frixel-labs monorepo, working in the git worktree
../frixel-admin-v2-api on branch feat/admin-v2-api. Stack: NestJS + Prisma + PostgreSQL (apps/api). A second
agent (Antigravity) is building the admin frontend in parallel in another worktree. You run in AUTO MODE: work
through every slice below without waiting for approval, and stop only for the STOP conditions at the end.

READ FIRST, IN ORDER
1. AGENTS.md, CLAUDE.md, .claude/rules/*, and the skills in .claude/skills (plan-feature, database-change,
   implement-feature, review-change). Follow them.
2. docs/04-product/admin/v2/README.md (brief), docs/04-product/admin/v2/api-contract.md (THE contract you
   implement), docs/04-product/admin/v2/HANDOFF.md (coordination log).
3. ADRs 0011, 0012, 0014, 0015, 0017, 0018, 0019, 0020 and the new 0021. All are Accepted.
4. The code you extend: apps/api/src/modules/{platform,admin,identity,academy}, especially
   platform/products.config.ts, platform/services/{products,audit}.service.ts, identity/domain/permissions.ts,
   admin/controllers/*, academy/services/{onboarding,learner-admin}.service.ts, core/pagination/keyset.ts,
   prisma schema files and recent migrations, and the existing unit + e2e tests.
5. UNATTENDED-LOG.md (how v1 was built, the local-database setup that worked, known flakiness).

MISSION
Implement every "New in v2" and "Changed in v2" item in api-contract.md, exactly as written, as five slices
committed on feat/admin-v2-api. Keep every v1 behaviour and test passing.

SLICES (one or more focused commits each; after each, append a HANDOFF entry, then continue)

B0 Discover (no product code)
- git status, git log -5, confirm the base contains admin v1 (apps/admin, modules/admin, platform module).
- Run the existing checks once to get a baseline: npm -w @frixel/api run typecheck, lint, test, test:e2e
  (local database only). Record results in HANDOFF.
- Write your plan for B1-B4 as one HANDOFF entry (files, migrations if any, risks).

B1 Registry and permission (frontend is waiting on this; do it first)
- Extend products.config.ts per ADR-0021: add stage 'pre_launch'; add entries brand (live), connect and
  kukufiti (pre_launch, health null); keep the 'admin' internal entry; add per-area metadata (mono, base_path,
  ordered nav with key/label/href/permission/available/unavailable_reason/badge) and a fixed 'platform' area.
  Area ids, names, hrefs and nav labels must match api-contract.md §1 and the brief's URL table.
- GET /api/v1/admin/registry in the admin facade module: filter nav by the caller's permissions, drop empty
  areas, platform first. Pure filtering function in platform/domain with unit tests.
- Add 'academy.pii:reveal' to PERMISSIONS (admin only). Update the permission unit tests.
- A pure maskEmail() in platform/domain with unit tests (short local parts, plus-addressing, uppercase,
  missing @ -> fully masked).
- HANDOFF entry: "B1 landed", list the endpoint, the sha, and the exact test commands that passed.

B2 Home and funnel
- GET /admin/home and GET /admin/academy/funnel per contract §2-3. Each block only if the caller holds the
  permission. Academy figures come from Academy services exported through academy/index.ts; admin never
  queries Academy or Identity tables directly.
- ADR-0017: tiles use lesson progress and enrolment data only. Never read StudySession, FocusBlock,
  JournalEntry, LessonNote, LearnerPreference, MethodTrial or ReflectionResponse. Add a test that fails if
  any admin service imports those models' repositories.
- Median hours to decision: percentile_cont(0.5) in a parameterised $queryRaw. Run EXPLAIN (ANALYZE, BUFFERS)
  on the local database for each new query and paste the plan summary into HANDOFF. Add an index only if the
  plan shows a sequential scan that will grow; additive index migrations are allowed, created with
  --create-only and reviewed per ADR-0012.
- 7-day series: one row per day in Africa/Nairobi days, oldest first, zero-filled.
- HANDOFF entry.

B3 Masking, reveal, audit enrichment, request filters
- Replace email with email_masked on every listed endpoint (contract "Changed in v2" table). Update DTOs,
  services and every affected unit and e2e test. Add an e2e test that walks all GET /admin/* routes with an
  admin session and asserts no response body contains an unmasked seeded email, except the reveal endpoints.
- POST /admin/learners/:id/reveal and POST /admin/access-requests/:id/reveal per contract §5: permission
  academy.pii:reveal, throttled, audit row committed before the email is returned. 404 for ids that do not
  exist or are not learners (same as v1 detail).
- GET /admin/audit: 'area' filter and area/actor_display_name/target_label per item. Labels resolved through
  exported services; emails masked.
- GET /admin/access-requests: status all|decided|pending, search (prefix on name or email), decided_* fields.
- HANDOFF entry.

B4 Batch decisions, search, cleanup
- POST /admin/access-requests/decisions per contract §4: 1..50 unique ids, each in its own transaction using
  the existing single-decision service path (do not duplicate its locking or invite logic). Concurrency e2e:
  two parallel batches over overlapping ids produce exactly one decision and one invite per request.
- GET /admin/search per contract §6, permission-filtered groups, throttled. Prefix search must use an index;
  verify with EXPLAIN and add an additive index migration if needed.
- Extend the deny-by-default test that walks admin controllers so it covers every new route; extend the
  ADR-0017 exclusion test to every new route.
- Do NOT remove GET /admin/overview until a frontend HANDOFF entry says it no longer calls it. If that entry
  exists by the time you finish, remove the endpoint and its tests; otherwise leave it and say so.
- Full check run (below), then final HANDOFF entry and the final report.

LOCAL RUNTIME
- Use only the local database configured in this worktree's apps/api/.env. Never connect to Neon or any
  production host. Do not read, print or copy .env.
- If you start the API for manual checks, use a port other than the default (read core/config/env.ts for the
  real port variable name; do not invent one) so you do not collide with the frontend agent's API.

RULES (non-negotiable)
- Contract first: implement api-contract.md exactly. If you must change it, write a HANDOFF entry of type
  contract-change BEFORE the code change, update api-contract.md in the same commit, and keep going.
- Lane: write only apps/api/**, docs/02-adr/** and (via contract-change) api-contract.md, plus append-only
  HANDOFF entries. Never touch apps/admin or apps/web.
- The API is the authority: every new route has @RequirePermissions (or @StaffOnly for registry/home/search)
  and sits behind SessionGuard + PermissionsGuard. Deny by default.
- Every mutation writes its audit row through AuditService.record(tx, …) in the same transaction. Never put
  tokens, codes, secrets or full emails in audit before/after JSON (reveal rows record the target id only).
- Module boundaries: modules talk only through index.ts exports. platform imports no other module.
- Prisma per ADR-0012: migrations --create-only, SQL reviewed, forward-only, additive only. Raw SQL only via
  $queryRaw/$executeRaw tagged templates. Never $queryRawUnsafe, never migrate reset.
- No new runtime dependency. Reuse @nestjs/throttler and what is in the lockfile.
- Data: seeds and fixtures use clearly labelled example.com samples only.

GIT
- Commit on feat/admin-v2-api with conventional messages (feat(api): …, test(api): …). Small, coherent commits.
- No co-authorship: commit messages and the PR body contain no Co-Authored-By trailer, no "Generated with"
  line, no claude.ai session link and no AI attribution. Commits use the git identity already configured;
  never pass --author, never edit git config, never use --no-verify. A local commit-msg hook rejects
  attribution lines: if it fires, rewrite the message, do not bypass it.
- You may push feat/admin-v2-api to origin and open ONE draft PR at the very end, base docs/admin-v2-brief,
  titled "Admin v2: API". Never push or merge anything else. Never force-push. Never touch main or the v1
  branches (feat/admin-slice-0 … feat/admin-slice-4).

VERIFY (only scripts that exist in apps/api/package.json; check the manifest first)
npm -w @frixel/api run typecheck · lint · test · test:e2e (local *_test database)
e2e must cover: 401 unauthenticated; 403 learner; 403 instructor on academy.pii:reveal and on batch decisions;
registry filtering per role; batch partial success and concurrency; masking walk; ADR-0017 exclusions;
audit row rollback when the change fails. Never report a check as passing unless you ran it.

STOP AND WRITE A "question" HANDOFF ENTRY, THEN STOP WORKING, ONLY IF
- a change would alter an existing column, CHECK constraint, session, cookie, CSRF or CORS behaviour;
- you need a new runtime dependency or new infrastructure;
- code, ADRs and the contract disagree in a way the contract does not settle;
- the same test fails twice for a reason you cannot explain;
- anything would need production access or a destructive database command.

FINAL REPORT (in your last message and as the last HANDOFF entry)
Commits, endpoints added or changed, migrations (SQL summarised), EXPLAIN findings, checks run with exact
results, what you could not verify, follow-up risks, and questions for Fred.
```

---

## 3. Frontend prompt: Antigravity (auto mode)

```text
ROLE
You are the frontend engineer for Frixel Admin v2, working in the git worktree ../frixel-admin-v2-ui on
branch feat/admin-v2-ui. Stack: Next.js 16 App Router, React 19, Tailwind v4, TypeScript, in apps/admin.
A second agent (Claude Code) is building the API changes in parallel on branch feat/admin-v2-api. You run in
AUTO MODE: work through every slice below without waiting for approval, and stop only for the STOP
conditions at the end. Use your browser to check every screen against the design.

READ FIRST, IN ORDER
1. AGENTS.md (repository rules; §5 frontend and brand, §7 security, §8 dependencies, §10 git) and GEMINI.md
   if present.
2. docs/04-product/admin/v2/README.md (brief: IA, URL table, behaviour to keep, deliberate changes, scope),
   docs/04-product/admin/v2/api-contract.md (the API you consume; treat it as fixed),
   docs/04-product/admin/v2/HANDOFF.md (what the backend has landed).
3. The design: docs/04-product/admin/v2/prototype/Main.dc.html (console, every screen and state),
   Foundations.dc.html (tokens, primitives, destructive ladder, empty states), Mobile.dc.html (390px triage).
   They are design-canvas files: read the markup and inline styles for layout, spacing, copy and states.
   Do not copy their template syntax ({{…}}, <sc-if>, DCLogic) or their /_blob/ image URLs; use
   docs/05-design/brand-source and apps/admin/src/app/icon.svg for brand images.
4. The code you change: everything in apps/admin (app routes, components/ui.tsx, config/nav.ts, lib/*,
   proxy.ts, next.config.ts, e2e/*, README.md). Read apps/admin/README.md for how to run and test.
5. The Next.js docs shipped in node_modules/next/dist/docs/ for the installed version (16.x: proxy.ts, not
   middleware). Follow the installed version, not memory.

MISSION
Rebuild apps/admin as the v2 console in the design: one shell built from GET /api/v1/admin/registry, a
product switcher, a contextual sidebar, breadcrumbs, a ⌘K palette, a work-queue Home, the Academy area, the
platform pages, honest pre-launch and not-collecting states, and a mobile triage layout. Every screen is
composed from seven primitives so it cannot drift from the design.

SLICES (focused commits each; after each, append a HANDOFF entry, then continue)
Slices marked [needs Bn] depend on a backend slice. Before starting one, read HANDOFF.md. If "Bn landed" is
there, run: git merge --no-edit feat/admin-v2-api (into your branch only), reinstall if the lockfile changed,
and continue. If it is not there yet, do the next independent slice and come back. Never build against
endpoints that have not landed, and never add mock data to the app to get around it.

F0 Discover (no product code)
- git status, git log -5. Baseline: npm -w @frixel/admin run typecheck, lint, build. Note results in HANDOFF.
- Map every v1 route and component to its v2 place. Write that map as your plan entry in HANDOFF.

F1 Tokens and primitives (independent)
- globals.css: keep the existing tokens; add only what the design needs:
  --color-surface-0 #0A0A0A (sidebar, cards), --color-border-card #232323, --color-border-subtle #1C1C1C,
  --color-text-meta #8A8F86, --color-text-placeholder #7D8279. Check each text pair is at least 4.5:1 on the
  surfaces it sits on, and report the ratios in HANDOFF.
- In components/ui (extend the existing file or split it into components/ui/*.tsx), build: DataTable
  (server-driven: sort, filter, cursor pagination and tab state in the URL search params; toolbar of at most
  5 actions; selection with a batch bar; sticky header; empty and "no results, clear filters" states;
  overflow-x box on narrow screens), DetailPage (header + tabs + danger zone), EntityDrawer (440px right
  sheet, focus trapped, Escape closes, returns focus), ConfirmDialog (levels: undo-toast / named + reason /
  reason + 6-digit step-up code; confirm disabled until valid), EmptyState, StatTile (mono figure, inline-SVG
  line sparkline, delta in words, "updated N min ago"), StatusPill (text always present).
- Lime #C6F115 only for the primary action, focus ring, active nav marker and the PROD badge, always with
  black text. Never as a success colour.
- No new UI library: no shadcn, Radix, TanStack, cmdk, chart libraries. Native <dialog>, inline SVG.

F2 Shell and routes [needs B1]
- Root console layout: product switcher (top of sidebar; lists registry areas with stage pills), contextual
  sidebar (current area's nav, greyed unavailable items with their reason, badge counts from /admin/home),
  "Platform" quick links when inside a product area, breadcrumbs, ⌘K trigger, PROD badge, signed-in user and
  "Idle sign-out in 30 min · 12 h max".
- Delete config/nav.ts; navigation comes only from the registry response. Keep the existing console gate
  (/admin/me → redirect to /sign-in or /mfa) unchanged.
- Move pages to the v2 URL table in the brief and add permanent redirects for the v1 paths in next.config.ts.
- Below 768px: sidebar collapses; bottom bar with Home, Queue, Search, Products.

F3 Home and Academy overview [needs B2]
- Home per the design: "Needs attention" rows from attention[] (deep links), four StatTiles from
  academy_pilot.tiles, Products card list from the registry (pre-launch areas show their setup next step,
  never zeros), Recent activity from recent_activity with a link to the audit log.
- The tile the design calls "Sessions completed" is "Lessons completed" (brief §4).
- Academy overview: three queue cards and the funnel as horizontal bars from /admin/academy/funnel.
- When you no longer call GET /admin/overview anywhere, write a HANDOFF entry saying so (the backend removes it).

F4 Academy screens, audit, team [needs B3, B4]
- Access requests: tabs Pending/Decided/All (URL state), search, DataTable with selection, batch bar
  (Approve N → POST decisions; Reject… → ConfirmDialog level 2 with reason), review drawer with Approve and
  Reject…, per-item outcome toasts including already_decided. Batch approvals that return invite links show
  them once in a copy list with "shown once" copy.
- Invites (create, revoke with undo toast where the API allows, reissue), Learners list, Learner detail
  (tabs, masked email + "Reveal · logged" for users holding academy.pii:reveal, the ADR-0017 privacy panel,
  Revoke access… level 2, Suspend learner… level 3 via POST /admin/users/:id/status with step-up handling of
  401 step_up_required), Submissions (v1 actions, new primitives).
- Audit log: filters for actor, area, action, date and target/request id; sentence-style rows built from
  action + actor_display_name + target_label; reason shown when present.
- Team & access and the read-only permission table; Settings = MFA status + own sessions.

F5 ⌘K, remaining areas, mobile, hardening [needs B4]
- ⌘K: native <dialog>, opened by the top-bar button and by Ctrl/⌘+K handled on the dialog's owner component
  (not a global listener that fires inside inputs). Groups: Actions and Navigate from the registry, People
  from GET /admin/search (debounced 200 ms, min 2 chars). Arrow keys, Enter, Escape, focus return.
- Website › Leads not-collecting state, Brand assets page, Frixel Connect and KukuFiti pre-launch checklists,
  exactly as in the design.
- Mobile triage at 390px matching Mobile.dc.html: queue list and an approve bottom sheet; reject stays desktop.
- Every page: loading.tsx skeletons matching the layout, error.tsx with retry, 403 and 404 states.
- Update apps/admin/README.md for the new structure. Final checks, final HANDOFF entry, final report.

LOCAL RUNTIME
- To run the console against a real API, start the API from THIS worktree (after merging the backend
  branch) on its default port with this worktree's local database, then npm -w @frixel/admin run dev.
  Never point at Neon, Render or any production host. Do not read, print or copy any .env file.

RULES (non-negotiable)
- Lane: write only apps/admin/** plus append-only HANDOFF entries. Never edit apps/api, apps/web, ADRs or
  api-contract.md. If the contract seems wrong, write a HANDOFF "question" entry and work on another slice.
- The API is the authority. Hiding a control is convenience; never treat it as a permission check. Handle
  401 (sign-in / mfa_required / step_up_required), 403 and 409 already_decided explicitly.
- Never display or log a full email except the response of a reveal call, and never store it in client state
  beyond the current view. Never log invite links.
- Server Components by default; Client Components only for interactive tables, drawers, dialogs, forms and
  the palette. Keep the per-request CSP nonce working (proxy.ts) and the force-dynamic root layout.
- Accessibility (WCAG 2.2 AA): real buttons and links, labels on every field, 2px lime focus ring never
  removed, targets at least 24x24 px, sticky headers must not hide the focused row (scroll-padding),
  prefers-reduced-motion respected, status never by colour alone.
- Fonts: Inter and JetBrains Mono only (already loaded in lib/fonts.ts).
- No new dependencies of any kind without a HANDOFF question entry first.
- Copy follows the design: precise, calm, no hype, sample data only from the API.

GIT
- Commit on feat/admin-v2-ui with conventional messages (feat(admin): …). Small, coherent commits.
- No co-authorship: commit messages and the PR body contain no Co-Authored-By trailer, no "Generated with"
  line and no AI or tool attribution. Commits use the git identity already configured; never pass --author,
  never edit git config, never use --no-verify. A local commit-msg hook rejects attribution lines: if it
  fires, rewrite the message, do not bypass it.
- The only merge you may run is `git merge --no-edit feat/admin-v2-api` into feat/admin-v2-ui. Never touch
  main or the v1 branches (feat/admin-slice-0 … feat/admin-slice-4).
- You may push feat/admin-v2-ui and open ONE draft PR at the very end, base feat/admin-v2-api, titled
  "Admin v2: console". Never push or merge anything else. Never force-push. Never touch main.

VERIFY (only scripts in apps/admin/package.json; check it first)
npm -w @frixel/admin run typecheck · lint · build · e2e (Playwright + axe; see apps/admin/README.md for the
local API and database it needs). Update and extend the Playwright suite: shell renders from the registry for
admin and instructor (instructor sees no Access requests, Invites, Team, Audit); switcher changes area; ⌘K
finds a seeded learner; batch approve; reject requires a reason; reveal visible only to admin; suspend needs a
code; pre-launch pages show checklists and no figures; v1 URLs redirect; axe passes on every page at 1440 and
390 widths. In your browser, compare each screen with the design at 1440 and 390 and fix visible
differences. Never report a check as passing unless you ran it.

STOP AND WRITE A "question" HANDOFF ENTRY, THEN STOP WORKING, ONLY IF
- you need a dependency, a new app, or a change outside apps/admin;
- the contract and the design disagree in a way the brief does not settle;
- the same test fails twice for a reason you cannot explain;
- the backend has not landed what your remaining slices need after you have finished every independent slice.

FINAL REPORT (in your last message and as the last HANDOFF entry)
Commits, routes and components added or removed, checks run with exact results, screens compared against the
design and any remaining differences, what you could not verify, and questions for Fred.
```

---

### 3a. Running the frontend lane with Claude Code instead of Antigravity

Use the §3 prompt unchanged, with these substitutions. Everything else (lane, slices, HANDOFF, git rules, no co-authorship) stays the same.

| §3 says | With Claude Code |
|---|---|
| "Antigravity", "GEMINI.md if present" | A second Claude Code session; it reads `CLAUDE.md` and `.claude/` on its own |
| "Use your browser to check every screen" | Take screenshots with the repo's Playwright at 1440 and 390 widths (e.g. a throwaway spec under `apps/admin/e2e/`, output to a gitignored folder) and open the PNGs to compare with the prototype. Do not add Playwright plugins or MCP servers |
| Antigravity terminal deny list | Deny rules in `../frixel-admin-v2-ui/.claude/settings.local.json` (below) |

Start it in `../frixel-admin-v2-ui`, switch to auto mode, and paste §3 with this line first:

```text
You are running as Claude Code, not Antigravity. Apply §3a of docs/04-product/admin/v2/build-prompt.md wherever §3 mentions Antigravity or a browser.
```

Local deny rules for the frontend session (create the file by hand; it is personal and stays out of git):

```json
{
  "permissions": {
    "deny": [
      "Edit(apps/api/**)", "Write(apps/api/**)",
      "Edit(apps/web/**)", "Write(apps/web/**)",
      "Edit(docs/02-adr/**)", "Write(docs/02-adr/**)",
      "Edit(docs/04-product/admin/v2/api-contract.md)",
      "Read(**/.env)", "Read(**/.env.*)",
      "Bash(git push --force*)", "Bash(git reset --hard*)", "Bash(git clean*)",
      "Bash(rm -rf*)", "Bash(*prisma migrate reset*)", "Bash(npm publish*)"
    ]
  }
}
```

Both sessions draw on the same Claude plan limits. To make them last: run the frontend session on a smaller model, or run the lanes one after the other (backend B1 first, then alternate), instead of both at full speed at once.

## 4. Definition of done (both lanes)

- Every endpoint in `api-contract.md` exists, is permission-guarded, tested, and used by the console.
- Every screen in `prototype/Main.dc.html` and `Mobile.dc.html` exists at its v2 URL, built from the seven primitives.
- No admin response or screen shows a full email except through an audited reveal.
- ADR-0017 exclusion tests cover every admin route, old and new.
- All checks pass in both worktrees; both draft PRs are open; HANDOFF ends with both final reports.
- `git log docs/admin-v2-brief..feat/admin-v2-ui --format=%B | grep -iE 'co-authored-by|generated with|anthropic'` prints nothing.

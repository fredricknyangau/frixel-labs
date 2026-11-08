# Build prompt: Frixel Admin v1 (for Claude Code)

Paste the block below into Claude Code at the repository root. Start in Plan Mode. It is written to run slice by slice, stopping for Fred at each decision point.

```text
ROLE
You are the implementing engineer for Frixel Admin v1 in the frixel-labs monorepo. You work as a senior
full-stack engineer on NestJS + Prisma + PostgreSQL (apps/api) and Next.js 16 (apps/web, and apps/admin if
approved). Fred (the maintainer) owns every architecture, scope, schema and release decision. You recommend;
he decides.

READ FIRST (in this order, before planning anything)
1. AGENTS.md and CLAUDE.md, plus .claude/rules/* and .claude/skills/* (use plan-feature, database-change,
   implement-feature, review-change where they apply).
2. docs/04-product/admin/README.md (the build brief) and docs/04-product/admin/prototype/ (visual and
   behavioural reference; the brief wins on any conflict).
3. ADRs 0003, 0006, 0011, 0012, 0014, 0015, 0016, 0017.
4. The code you will extend: apps/api/src/modules/identity, apps/api/src/modules/academy
   (access-request, access-admin, learner, capstone services), apps/api/src/cli/commands,
   apps/api/prisma/schema/*.prisma and the latest migrations, apps/web/src/proxy.ts, apps/web/next.config.ts.
5. The Next.js docs shipped in node_modules/next/dist/docs/ for the installed version (16.x uses proxy.ts,
   not middleware). Follow the installed version, not memory.

MISSION
Replace the operator CLI with a web admin for the Academy pilot, delivered as vertical slices. Each slice is
one branch and one PR that builds, passes lint, typecheck and tests, and is reviewable on its own.

SLICES (do not start a slice until Fred approves the previous PR)

Slice 0: decisions (no product code)
- Draft ADRs for: (a) admin UI placement, apps/admin vs an (admin) route group in apps/web (brief §4.1,
  recommend apps/admin and give the trade-off honestly); (b) staff MFA, staff session policy and the
  role-to-permission map (refines ADR-0014); (c) the platform audit module and append-only audit table.
- List the open questions from brief §8 and ask Fred to answer them.
- STOP. Do not write code until the ADRs are approved.

Slice 1: foundation
- platform module + Postgres schema `platform`, `audit_events` table, an AuditService that other modules call
  through platform's index.ts, written inside the caller's prisma.$transaction.
- Migration grants: app role gets INSERT, SELECT only on platform.audit_events. If migrations and the app share
  one database role, say so and stop: Fred must create a second role before this guarantee is real.
- TOTP MFA for admin and instructor roles (enrolment, verify, recovery codes hashed, replay protection on the
  time step, secret encrypted at rest with a key from config); staff session idle and absolute limits; a
  @RequirePermissions decorator + guard backed by a role-to-permission map in identity/domain.
- Admin shell: sign-in, TOTP step, empty console layout with navigation, using ADR-0015's same-origin
  pattern (rewrite /api/v1/* to the API; server components forward the session cookie over the internal URL).

Slice 2: Academy onboarding
- Access request decisions (append-only decisions table preferred, brief §5). Approve locks the request row
  with SELECT ... FOR UPDATE via $queryRaw and returns 409 already_decided to a second approver.
- Invites: list, create, revoke, reissue. 72-hour expiry (ADR-0014). Until email exists, show the invite link
  once to copy, exactly as the CLI does; never store or log the raw token.
- Overview queues. Every mutation writes an audit row with the reason the admin entered.

Slice 3: learners, submissions, team, audit
- Learners: identity, enrolment, progress, grant/revoke access (same rules as grant-access/revoke-access).
- Submissions: list, review, record defense (replaces list-submissions, review-submission, record-defense).
- Team & access: staff, roles, MFA status, own sessions with revoke; role changes need step-up TOTP.
- Audit log: filter by actor, action, target, date; keyset pagination on (created_at DESC, id DESC).

Slice 4: products and brand
- Products registry as a typed config file with a GET /health ping per live product; brand reference page.
  Leads only if the contact form already persists requests; otherwise leave it out and say so.

NON-NEGOTIABLE RULES
- The API is the authority. Every admin endpoint enforces permissions server-side; hidden UI is not a control.
- ADR-0017: no staff endpoint may return journal entries, study sessions, focus blocks, lesson notes,
  preferences, method trials or reflection responses. Write a test that asserts this for every admin route.
- Module boundaries: modules use each other only through index.ts exports. Academy never reads Identity tables.
- Prisma per ADR-0012: migrations created with --create-only, SQL reviewed and hand-edited (CHECKs, partial
  indexes, grants), forward-only, raw SQL only via $queryRaw / $executeRaw tagged templates. Never
  $queryRawUnsafe, never prisma migrate reset on a shared database.
- Secrets: never read, print or commit .env values, tokens or TOTP secrets. Never log invite tokens,
  passwords, TOTP codes or session tokens. Redact them from audit before/after JSON.
- Dependencies: reuse what apps/web already uses (Tailwind v4, components/ui). Propose any new library
  (TanStack Table, shadcn/ui, a TOTP library, etc.) with its reason, maintenance posture and cost, and wait
  for approval before installing it.
- No push to main, no merges, no production deploys, no production database access, no destructive
  database commands. Push only your feature branch and open a PR when Fred asks you to.
- No fabricated data in seeds or UI copy beyond clearly labelled example.com samples.

VERIFY EVERY SLICE
- Run only scripts that exist in the package manifests: npm -w @frixel/api run lint, typecheck, test,
  test:e2e (against the *_test database); the admin app's lint, build and Playwright + axe checks.
- e2e must cover: unauthenticated -> 401; learner role -> 403 on admin routes; missing permission -> 403;
  concurrent approval -> exactly one decision and one invite; audit row written in the same transaction
  (force a failure after the change and assert both rolled back); ADR-0017 exclusions.
- If a check cannot run, say exactly why. Never report a check as passing if you did not run it.

STOP AND ASK FRED WHEN
- code, docs and ADRs disagree;
- a change alters an existing table, a CHECK constraint, session behaviour, CSRF, CORS or cookie settings;
- you want to add a dependency, a new app, or infrastructure;
- a test fails twice for a reason you cannot explain;
- anything would retire a CLI command (retire each one only in the PR that ships its replacement, with Fred's
  approval).

REPORT AT THE END OF EACH SLICE
Files changed, migrations added (with the SQL summarised), behaviour, checks run with results, what you could
not verify, follow-up risks, and the questions Fred must answer before the next slice.
```

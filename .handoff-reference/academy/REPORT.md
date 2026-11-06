# Frixel Academy v1: final report

Branch `feature/academy-v1`. Nothing pushed, merged, rebased or reset. Date of work: 2026-11-06.

## 1. Slice status

| Slice | Commit | Status |
|---|---|---|
| Snapshot of earlier work | `c124a47` | Done (excluded `.handoff-reference/`, `HANDOFF.md`, tarball, `.tmp-components/`, `.claude/worktrees`) |
| D: docs (ADR-0011..0015, ADR-0004 superseded, AGENTS.md/rules/banners) | `9299a83` | Done. Gate met: ADR index updated, only named lines changed |
| S0: foundation (Nest 12, config, logging, health, Prisma 7, compose, boundary lint) | `cbc10ed` | Done. Gate met: `migrate deploy`, `/health` + `/ready`, tests run |
| S1: identity (invites, argon2id, sessions, lockout, CSRF) + Next rewrite | `04f3c27` | Done. Auth tests pass; login verified through the Next rewrite |
| S2: content pipeline, catalogue API, pilot content, public pages | `63b7ba8`, `a03485f` | Done. Publish idempotent (tests + CLI); public pages render |
| S3-S5: learner API, reader, progress, assessments | `42e4a45` | Done. Non-enrolled get 404; progress survives refresh and a second browser; scoring/idempotency tests pass; browser loop works |
| S6: setup guide, privacy update, responsive/a11y pass | `6a763aa` | Done with caveats (section 4) |
| S7: capstone pilot foundation | `af72cb3` | Done (backend + CLI + learner page). Gate met: access and review-history tests pass. **UI not browser-tested** (see §9) |

End-to-end acceptance (docs 07 §9): **passed** against the production build (`next build` + `next start`) on a fresh database, scripted with Playwright (see §7). Screenshots: `.handoff-reference/academy/01..13-*.png`.

## 2. Commands for Fred

```bash
docker compose up -d                                   # Postgres 16 on 127.0.0.1:5433 (+ frixel_academy_test)
cd apps/api && cp .env.example .env                    # local-dev values; never commit .env
npm run db:migrate:deploy                              # prisma migrate deploy
npm run build
npm run cli -- publish-content                         # validate + publish content/academy (idempotent); --dry-run to validate only
npm run cli -- create-invite --email you@example.com   # prints a single-use 72h link ONCE
npm run cli -- grant-access --email you@example.com --course relational-foundations
npm run start:dev                                      # API on http://127.0.0.1:4000 (Swagger at /api/v1/docs in dev)
# web (separate terminal)
cd apps/web && API_INTERNAL_URL=http://127.0.0.1:4000 npm run dev     # set API_INTERNAL_URL for BUILD and RUNTIME
# tests
cd apps/api && npm test && npm run test:e2e            # e2e needs compose Postgres; uses the *_test database only
# Prisma Studio
cd apps/api && npm run db:studio
```

`API_INTERNAL_URL` is used twice: by `next.config.ts` rewrites (resolved at **build** time) and by server components (`src/lib/api.ts`, **runtime**). Set it in both places. I tripped over this in testing.

## 3. Results

| Check | Result |
|---|---|
| API unit tests (Vitest) | 52 passed |
| API e2e tests (Vitest + supertest, real Postgres) | 78 passed (identity 22, content/catalogue 17, learner 23, capstone 8, health/migrations 8). Full run after S7, 6 files, 382 s |
| `tsc --noEmit` (api) / `eslint` (api) | clean / clean |
| `eslint` (web, `npm run lint`) | clean |
| `next build` (web) | succeeds; TypeScript passes |
| Migrations on an empty DB + `migrate diff` | pass (e2e `migrations.e2e-spec.ts`) |
| Docker image (`apps/api/Dockerfile`) | builds; runs non-root (uid 1000); `/ready` ok; no `/docs` in production |
| Responsive/keyboard matrix | `.handoff-reference/academy/responsive-matrix.md`: 70 page x viewport cells; the single failure (`/academy` 3px overflow at 320px) was fixed afterwards but the matrix was **not re-run** after the fix |
| First Load JS (gzip, **approximate**: root main files + chunks named in each route's client-reference manifest; Next 16 no longer prints sizes) | `/learn` ~206 kB, `/learn/courses/[course]` ~206 kB, lesson ~213 kB |

**Not run / not proven:** unit/component tests for the web app (no runner exists; none added); contrast measured with a tool (reasoned from brand tokens only: secondary text `#A8ADA4` on `#000`/`#141414`); screen-reader testing (NVDA/VoiceOver); real speech output (headless Chrome has 0 voices, so only the fallback path ran: Play ends with "Reading stopped."; play/pause/resume with a real voice is **untested**); Firefox/Safari; real phone devices; pause/resume of long speech across browsers; `next build` was run with the dev API URL.

## 4. Slice S6 caveats

- Setup guide is `content/academy/guides/postgresql-nodejs-ubuntu-24-04.md`. It is **not** wired into the web reader (the publish pipeline handles courses/lessons only). It was verified only inside a clean `ubuntu:24.04` Docker container as root. `sudo`/`systemctl` steps, the `~/.profile` edit and uninstall steps are marked **not verified**. A real finding: Node 26's tarball needs `libatomic1` on minimal Ubuntu (reproduced, then fixed). This host is Ubuntu 26.04, so nothing could be verified on a bare 24.04.
- `/privacy` is updated (still marked draft): accounts, hashes, sessions, attempt logs, progress, quiz attempts, cookie, local storage, logs, retention (honestly: not set; no automatic clean-up of `login_attempts` exists), deletion on request (manual operator procedure; **no delete-user CLI exists yet**).
- Keyboard: 0 of 25 tab stops on the lesson page lacked a visible focus indicator; the mobile outline drawer opens by keyboard and closes with Escape.

## 5. NestJS and Prisma learning notes: ten patterns in this codebase

1. **Module boundaries.** `apps/api/src/modules/identity/index.ts`, `identity.module.ts`, `eslint.config.mjs`. A module's `exports` and its `index.ts` barrel are its only public surface; ESLint `no-restricted-imports` fails any other import, and `test/unit/module-boundaries.spec.ts` proves the rule really fires.
2. **Dependency injection.** `src/core/core.module.ts`, `src/modules/academy/services/learner.service.ts`. Constructor parameters are resolved by type; `@Global()` modules (Core, Prisma) are available everywhere; `APP_GUARD/APP_FILTER/APP_PIPE` register global behaviour through DI.
3. **Guards.** `src/core/http/csrf.guard.ts`, `src/modules/identity/guards/session.guard.ts`. A guard answers "may this request proceed?" before the handler. `SessionGuard` depends only on exported providers, so other modules can use it.
4. **Pipes (validation).** `src/core/http/validation.ts`, `src/modules/identity/dto/auth.dto.ts`. Global `ValidationPipe` with `whitelist` + `forbidNonWhitelisted` turns DTO classes into a mass-assignment defence.
5. **Exception filters.** `src/core/errors/all-exceptions.filter.ts`. One `@Catch()` filter produces the `{error:{code,message,details?,request_id}}` envelope and never leaks stacks.
6. **Interactive transactions.** `src/modules/academy/services/assessment.service.ts` (`submit`). `prisma.$transaction(async (tx) => ...)`; repositories take an optional `tx` client so the service owns the boundary.
7. **Raw-SQL escape hatches.** `src/modules/academy/repositories/learner.repository.ts` (`lockProgress`), `publish.repository.ts` (`lockPublishing`). Tagged-template `$queryRaw`/`$executeRaw` only; values are bound parameters; `*Unsafe` is lint-banned.
8. **Migration editing.** `apps/api/prisma/migrations/*/migration.sql`. `prisma migrate dev --create-only`, then hand-append CHECKs, partial unique index, triggers; forward-only; `migrate diff --exit-code` proves schema and migrations agree.
9. **Error mapping.** `all-exceptions.filter.ts` (P2002 -> 409, P2025 -> 404, P2003 -> 409). Also: a failed statement aborts a Postgres transaction, so idempotent inserts use `createMany({ skipDuplicates })` (`ON CONFLICT DO NOTHING`) instead of catching P2002 and carrying on.
10. **e2e testing.** `test/support/app.ts`, `test/e2e/*.e2e-spec.ts`, `vitest.config.e2e.ts`. The real `AppModule` against a real Postgres `*_test` database; migrations applied once in `globalSetup`; `TRUNCATE` between tests; the helper refuses any DB whose name does not end in `_test`.

## 6. Raw SQL and why Prisma could not do it

| Where | SQL | Why |
|---|---|---|
| `20261106000000_foundation` | `CREATE EXTENSION citext`, `CREATE SCHEMA`, `academy.forbid_modification()` trigger fn | Prisma never creates extensions or functions |
| `*_identity` | CHECKs, `invites_one_open_per_email` partial unique index | No CHECK or partial-index syntax |
| `*_academy_content` | CHECKs, `num_nonnulls` check, immutability triggers on versions/assessments/questions/options | Same, plus triggers |
| `*_academy_learner_state` | CHECKs, `keep_first_completed_at` write-once trigger, immutability on attempts/events | Same |
| `learner.repository.ts` `lockProgress` | `SELECT ... FOR UPDATE` | Prisma has no row-lock API |
| `publish.repository.ts` `lockPublishing` | `pg_advisory_xact_lock` | No advisory-lock API |
| `health.controller.ts` | `SELECT 1` | Liveness of the pool |
| `test/support/app.ts` `resetDatabase` | `DO $$ ... TRUNCATE ... $$` | Catalog-driven truncate; identifiers come from `pg_tables` via `%I` |

`prisma migrate diff` reports no drift with all of the above present.

## 7. How the acceptance run was done

Playwright was not in the repo. I installed `playwright-core` **outside the repo** (scratchpad) and drove the system Google Chrome (headless). No dependency was added to the project. Script: fresh DB -> `migrate deploy` -> `publish-content` -> `create-invite` -> accept in browser -> `grant-access` -> log in -> dashboard -> course -> lesson 1 -> read-aloud (fallback only) -> wrong quiz -> feedback -> retry passes -> mark understood -> completed -> refresh keeps state -> log out -> second browser logs in -> dashboard continue card -> lesson 2 opens. The script is not committed (scratch tooling).

## 8. New dependencies (apps/api unless stated)

`@nestjs/{common,core,platform-express}` framework; `@nestjs/config` + `zod` validated env; `@nestjs/swagger` OpenAPI (dev only); `@nestjs/terminus` health; `@nestjs/throttler` auth rate limit (ADR-0014); `nestjs-pino`/`pino`/`pino-http` JSON logs + redaction; `@prisma/client`, `@prisma/adapter-pg`, `pg`, dev `prisma` (ADR-0012; pinned 7.10.1 because the `latest` tag is an 8.0 release candidate); `argon2` password hashing; `helmet` secure headers; `cookie-parser` session cookie; `class-validator`/`class-transformer` DTO validation; `markdown-it`, `markdown-it-container`, `shiki` publish-time rendering (ADR-0013); `yaml` front matter; `reflect-metadata`, `rxjs` Nest requirements. Dev: `@nestjs/cli`, `@nestjs/testing`, `vitest`, `vite`, `supertest`, `typescript` 6, `eslint` + `typescript-eslint`, `pino-pretty`, type packages. **Web: none added.** Not used on purpose: Nest "Observe" (third-party telemetry from the scaffold's AGENTS.md).

`npm audit` reported 10 vulnerabilities (1 critical) on the root install. **I did not triage them**; please run `npm audit` before any release.

## 9. S7 (capstone foundation)

Built (commit `af72cb3`): `CapstoneDefinition`, `LearnerProject`, `Milestone` (the 8 SDLC stages of docs 09 §3), `MilestoneSubmission` (links + text only, immutable versions), `Review` (rubric scores 1-4 over the 10 dimensions of docs 09 §7; `accepted` / `revision_requested`; immutable). Migration `*_academy_capstone` has CHECKs and immutability triggers.

- Learner API: `GET /learn/capstone/:slug`, `POST .../project` (idempotent), `POST .../milestones/:stage/submissions`, `GET .../milestones/:stage` (full evidence + review history). Access = active enrolment in a course of the capstone's path, otherwise 404. Submitting is only allowed from `not_started` / `revision_requested`; concurrent submissions are serialised with `SELECT ... FOR UPDATE` (one wins). Links must be http(s), max 5, no credentials.
- Reviewer actions (CLI only): `seed-capstone`, `list-submissions`, `review-submission`. Rules: feedback required; an `accepted` review cannot carry a score of 1; only the latest submission of a milestone that is awaiting review can be reviewed, once.
- Learner page `/learn/capstone/[slug]` (+ link from the course roadmap). **This page and its forms were type-checked and linted but not opened in a browser**, and the web app was not rebuilt after S7.
- Not built (by design): evidence files, ToolDecision / ReleaseRecord / OperationsReview entities, final walkthrough workflow, a learner-visible reviewer identity beyond `cli:<os user>`, a graduation checklist, per-path pass thresholds.

## 10. ADRs and doc edits

New: ADR-0011 (NestJS), 0012 (Prisma, SQL-first), 0013 (content workflow), 0014 (auth), 0015 (web<->API). ADR-0004 status line only -> "Superseded by ADR-0011"; ADR index updated. `AGENTS.md` §3/§4/§6 and `.claude/rules/backend.md`, `database-and-migrations.md` changed line-by-line. Banners + mapping tables on docs 06, 08, Academy README and 07.

### Doc conflicts found

- ADR-0005's body still says "asyncpg"; ADR-0012 amends it but I did not edit ADR-0005 (only named edits allowed). The ADR index notes the amendment.
- Academy docs 02 mention Source Serif 4 and forbid a handwriting font; the marketing Instrument Serif exception is unrelated to `/learn`, which uses Inter + JetBrains Mono only (the serif font is loaded globally by the root layout but never used in `/learn`).
- docs 03 §3 lists "short structured response, manually reviewed" as a first-release type; not built (spec limited v1 to the three objective types).
- docs 08 §9 open decisions: Git-managed vs DB-backed content (decided here: Git + published versions, ADR-0013, revisit when non-engineers author); hosted TTS (not adopted; browser speech only); cohort-specific availability, manual review beyond short answers, AI summaries, course assistant, mentoring (all untouched/undecided).
- `AGENTS.md` requires planning before non-trivial work; this run followed your unattended instruction instead, and the plan lives in the ADRs and this report.

## 11. Security notes and known limitations

- Session cookie `frixel_session`: HttpOnly, SameSite=Lax, Path=/, Secure except on localhost origins; SHA-256 of a 256-bit token stored; 14-day sliding / 30-day absolute; rotated on login; revoked on logout.
- CSRF: global guard (Origin allow-list + required `X-Frixel-Request: 1`). Brute force: append-only `login_attempts`, exponential lockout per account and per IP, plus per-IP throttler (in-memory, resets on restart).
- Logging: one line per request with `request_id, route (pattern, not URL), method, status, duration_ms, user_id`; no bodies, cookies, query strings or tokens. Redaction is a second line of defence. I verified by eye on the live log, not with an automated test.
- Authorisation: enrolment/prerequisite checks live in services; non-enrolled/other-user access returns 404; locked lessons return 409 `prerequisite_not_met`.
- Limitations: no e-mail, no password reset, no MFA, no admin UI (CLI only), no self-enrolment endpoint (`selfEnrol` flag exists, unused), no data-deletion command, no retention job, no least-privilege split of DB roles (one role owns schema and runs the app), `userId` in Academy is a soft reference (no cross-schema FK), account lockout can be triggered against a victim by someone who knows their e-mail (inherent trade-off), setup guide not in the reader, lesson removal is rejected at publish time (v1), content authors are trusted (HTML safety relies on `html:false` at publish).
- Leftovers on this machine: docker image `frixel-api:dev`, databases `frixel_accept` (and a dev test user `fred.test@example.com` in `frixel_academy`), `ubuntu:24.04` image. Nothing outside the repo was modified except Docker images/containers and the scratchpad.

## 12. Pilot content Fred must review technically before real learners see it

`content/academy/courses/relational-foundations/lessons/*.md` (all `review_status: draft`, reviewer "pending"): confirm every statement, especially: UNIQUE allows multiple NULLs by default; CHECK passes on NULL; FK default `NO ACTION` rejects delete; no automatic index on referencing columns; partial unique index behaviour; the 15-minute-per-lesson style time estimates (guesses); and quiz wording for single correct answers. SQL outputs were produced by real runs on PostgreSQL 16.15 (docker `postgres:16`), but the `\d` listing and error text should be re-run on your own machine. Also review `paths/postgresql-foundations/path.yaml` and `course.yaml` wording ("Proposed pilot"), the setup guide, and the `/privacy` draft (legal review needed).

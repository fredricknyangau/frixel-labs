# Frixel Academy (Frixel Labs Monorepo)

Frixel Academy is a **pilot-stage, free, invitation-only** software engineering learning platform with **no active learners**, built as the PLP Week 6 capstone inside the Frixel Labs monorepo. It pairs a structured curriculum (*Build with AI, Ship It Properly*) with a server-authoritative study loop (`Plan → Focus → Check → Reflect → Done`) so learners practice specifying, testing, securing, and defending real systems rather than passively reading lessons.

---

## Live URLs

- **Web (Frixel Academy):** https://frixellabs.vercel.app/academy
- **API Health (liveness):** https://frixel-api.onrender.com/api/v1/health
- **API Readiness (DB check):** https://frixel-api.onrender.com/api/v1/ready

> **Cold-start note:** The API runs on Render's free tier and Neon PostgreSQL idle-suspends between requests, so the first request after inactivity can take up to ~1 minute to wake (`~29s` observed on cold `/api/v1/health`, `~1.5s` once warm).

---

## Repository Layout & PLP Mapping

The repository uses npm workspaces (`apps/*`, `packages/*`) without restructuring existing boundaries:

| Path | PLP Mapping | Responsibility |
|---|---|---|
| `apps/api/` | `api/` | NestJS 12 + Prisma 7 + PostgreSQL 16 modular monolith backend (`Identity`, `Academy`, `Admin`, `Platform`, `Site`). API e2e specs live in `apps/api/test/e2e/*.e2e-spec.ts`. |
| `apps/web/` | `client/` | Next.js 16 App Router frontend serving both the Frixel Labs company site and the Frixel Academy marketing & learner app. |
| `apps/admin/` | *(internal)* | Staff operations console (invites, enrolments, content publish runs, feedback triage, audit logs). |
| `content/` | *(curriculum)* | Versioned Markdown/YAML curriculum (`content/academy/` — 1 flagship path, 1 course, 7 modules, 48 lessons, 1 capstone brief, competencies). |
| `docs/` | *(documentation)* | ADRs, architecture docs, product briefs, and README screenshots (`docs/screenshots/`). |

---

## SDG Alignment

- **Primary — SDG 4 (Quality Education):** Frixel Academy is free during the pilot with no payment details requested, designed for phone-first reading across Modules 00–02 with offline-resilient browser drafts, and gates progression on concrete evidence (server-scored hint-first checks, private reflections, and sequential prerequisite unlocks) rather than passive page views.
- **Secondary — SDG 8 (Decent Work and Economic Growth):** Every lesson outcome maps to job-task competencies (`content/academy/competencies.yaml`), and the flagship path culminates in an 8-stage SDLC capstone with a live engineering defense and an opt-in proof portfolio (`apps/api/src/modules/academy/services/portfolio.service.ts`).

---

## Features

### Core Features
- **Invite-only onboarding & authentication:** Single-use 72-hour invite links (`POST /api/v1/auth/invites/:token/accept`), `argon2id` password hashing, SHA-256 hashed 256-bit `HttpOnly` session cookies (`SameSite=Lax`, `Secure` off-localhost), `CsrfGuard` (`ALLOWED_ORIGINS` + `X-Frixel-Request: 1`), and staff TOTP MFA + step-up auth.
- **Today dashboard (`/learn`):** Personalized next lesson, active module state, configurable weekly session target, spaced-review card, and evidence-gated tool unlocks (Journal after 1 session, Review after 1 quiz, Method trial after 3 sessions).
- **Roadmap & sequential locking (`/learn/map`):** Map and List views across all 7 modules; unenrolled courses return `404`, and locked lessons return `403 lesson_locked` or `409 prerequisite_not_met`.
- **Hint-first formative assessments:** Deterministic server scoring with client-UUID idempotency keys; a first wrong answer returns misconception explanations and hints without revealing the solution until a second attempt or explicit reveal.
- **Profile, study preferences & Kenya DPA data export (`/learn/profile`):** Study theme/reading preferences (Plain reading, cream/graph paper), custom focus/break durations, weekly study windows, active session revocation, and one-click JSON export of all learner data (`/api/v1/academy/me/export`).

### Advanced Feature — Server-Authoritative Guided Study Session (`Plan → Focus → Check → Reflect → Done`)
- **Backend state machine (`apps/api/src/modules/academy/services/study/session.service.ts`):** Uses row-level transactional locking (`lockSession`) to enforce strict step ordering (`planDoneAt → focusDoneAt → checkDoneAt → reflectDoneAt`) only after verifying server-side evidence (a goal or lesson, a completed `FocusBlock`, a submitted assessment attempt when a quiz exists, and a saved `JournalEntry`). A PostgreSQL partial unique index guarantees at most one open `FocusBlock` per learner across devices, remaining timer duration is computed from server timestamps (`plannedEndAt` and `pausedTotalMs`), and logging a session promotes lesson completion transactionally.
- **Frontend workspace (`apps/web/src/features/learn/session-flow/session-flow.tsx`):** Unified notebook reader with method selection (`Read and annotate`, `Listen (read aloud)`, `Practice first`), cross-tab server-clock timer panel, editable margin notes, browser speech Read-Aloud, private journal reflection, and idempotent post-session clarity rating (1–5).

---

## Screenshots

| Academy Landing (`/academy`) | Learner Dashboard — Today (`/learn`) |
|---|---|
| ![Academy landing page](docs/screenshots/01-academy-landing.png) | ![Learner Today dashboard](docs/screenshots/02-learner-dashboard.png) |

| Roadmap with Locked & Unlocked Modules (`/learn/map`) | Guided Study Session — Plan Step |
|---|---|
| ![Course roadmap showing unlocked and locked modules](docs/screenshots/03-roadmap.png) | ![Study session Plan step with goal and method selector](docs/screenshots/04-study-plan-step.png) |

| Guided Study Session — Focus Step & Running Timer | Check Step — Hint-First Feedback After Wrong Answer |
|---|---|
| ![Study session Focus step with active 25:00 timer](docs/screenshots/05-study-focus-timer.png) | ![Assessment Check step showing hints and misconception feedback](docs/screenshots/06-assessment-hint.png) |

| Reflect Step — Private Journal & Understanding Check | Mobile Today Dashboard (`390px`) |
|---|---|
| ![Study session Reflect step with journal prompts](docs/screenshots/07-reflect-journal.png) | ![Mobile 390px dashboard with bottom navigation](docs/screenshots/08-mobile-dashboard.png) |

| Profile & Kenya DPA JSON Data Export (`/learn/profile#data`) |
|---|
| ![Profile page showing Portfolio and Download my data button](docs/screenshots/09-profile-data-export.png) |

---

## Tech Stack

| Layer | Technology & Version | Source |
|---|---|---|
| **Runtime** | Node.js `>=24` | `apps/api/package.json` |
| **Backend (`api/`)** | NestJS `^12.3.3`, TypeScript `^6.0.2`, `argon2 ^0.45.2`, `zod ^4.6.7`, `pino ^10.0.0`, `helmet ^8.3.0` | `apps/api/package.json` |
| **Database & ORM** | PostgreSQL `16` (`postgres:16`), Prisma `7.10.1` (`@prisma/client`, `@prisma/adapter-pg`) | `docker-compose.yml`, `apps/api/package.json` |
| **Frontend (`client/`)** | Next.js `16.4.5`, React `19.2.8`, Tailwind CSS `^4`, Framer Motion `^12.43.0`, TypeScript `^5` | `apps/web/package.json` |
| **Testing** | Vitest `^4.1.2`, Supertest `^7.3.1`, Node test runner, Playwright `^1.65.0`, `@axe-core/playwright ^4.14.0` | `apps/api/package.json`, `apps/web/package.json` |
| **Deployment** | Vercel (`client/`), Render (`api/`), Neon (PostgreSQL 16), GitHub Actions CI | `DEPLOYMENT.md`, `.github/workflows/ci.yml` |

---

## Architecture

The backend (`apps/api`) is a **modular monolith** organized into five domain modules (`Identity`, `Academy`, `Admin`, `Platform`, `Site`) whose import boundaries and raw-SQL safety (`$queryRawUnsafe` forbidden) are enforced by ESLint (`apps/api/test/unit/module-boundaries.spec.ts`). Data lives in a single PostgreSQL 16 database separated into four schemas (`identity`, `academy`, `platform`, `site`) with 26 forward-only SQL migrations, `CHECK` constraints, and partial unique indexes. Authentication uses host-only `HttpOnly` session cookies backed by `identity.sessions` plus a global `CsrfGuard` requiring `ALLOWED_ORIGINS` and `X-Frixel-Request: 1`. The Next.js frontend (`apps/web`) proxies `/api/v1/*` to `API_INTERNAL_URL` via `next.config.ts` rewrites, keeping cookies first-party so no CORS configuration is needed.

---

## Local Setup

### Prerequisites
- Node.js `>=24` and npm
- Docker with Docker Compose (for local PostgreSQL 16 on `127.0.0.1:5433`)

### Run Locally
```bash
# 1. Clone and install dependencies
git clone <repository-url>
cd frixel-labs
npm install

# 2. Start local PostgreSQL 16 (frixel_academy + frixel_academy_test on 127.0.0.1:5433)
docker compose up -d

# 3. Copy local-dev environment templates (never commit .env files)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# 4. Apply migrations and build the API
npm -w @frixel/api run db:migrate:deploy
npm -w @frixel/api run build

# 5. Publish the Academy curriculum and seed a local demo learner
npm -w @frixel/api run cli -- publish-content --dir ../../content/academy
npm -w @frixel/api run cli -- create-invite --email demo@example.test --role learner
# Open the printed /invite/<token> link once the web app is running to set a password, then grant course access:
npm -w @frixel/api run cli -- grant-access --email demo@example.test --course build-with-ai-ship-it-properly

# 6. Start the API (port 4000) and Web app (port 3000) in separate terminals
npm -w @frixel/api run start:dev
npm -w web run dev
```

Visit `http://academy.localhost:3000` for Frixel Academy (and `http://site.localhost:3000` for the company site).

---

## Testing

### Commands
```bash
# API unit tests (Vitest)
npm -w @frixel/api test

# API database-backed e2e tests (requires local Docker Postgres on 127.0.0.1:5433)
npm -w @frixel/api run test:e2e

# Web unit tests, lint, and typecheck
npm -w web test
npm -w web run lint
npm -w web exec -- tsc --noEmit

# Web Playwright e2e tests (requires running local API, Web server, and seeded test learner)
npm -w web run e2e
```

### Verified Test Counts (2026-12-03)
- **API unit (`npm -w @frixel/api test`):** `24/24` files, `282/282` tests passed (`16.17s`).
- **API e2e (`npm -w @frixel/api run test:e2e`):** `36/36` files, `436/436` tests passed (`311.52s`) against local Docker PostgreSQL 16.
- **Web unit (`npm -w web test`):** `19/19` suites, `106/106` tests passed (`2.28s`).
- **Web Playwright e2e (11 non-evidence specs on `fix/capstone-blockers`):** `62/62` tests verified passing (`54/54` across 10 specs in the full run + `8/8` in `e2e/study-routes.spec.ts`).

### High-Risk Domain & Security Test Coverage
- **Unenrolled `404` isolation & sequential `403 lesson_locked`:** `apps/api/test/e2e/academy-learner.e2e-spec.ts`
- **Assessment hint-first reveal & idempotent replay:** `apps/api/test/e2e/assessment-reveal.e2e-spec.ts`
- **Single open `FocusBlock` per user & server-clock timer:** `apps/api/test/e2e/study.e2e-spec.ts` and `apps/api/test/e2e/study-constraints.e2e-spec.ts`
- **Guided study session step ordering & evidence gates:** `apps/api/test/e2e/session-steps.e2e-spec.ts`

---

## Deployment & Contributions

- **Deployment guide:** [DEPLOYMENT.md](DEPLOYMENT.md)
- **Authorship & contributions:** [CONTRIBUTIONS.md](CONTRIBUTIONS.md)

---

## Honest Limitations

- **Pilot-stage, no active learners:** Frixel Academy is free and invitation-only with zero active learners; no user growth, completion, or revenue metrics are claimed.
- **Playwright e2e coverage is HOST-mode only:** CI runs Playwright with `NEXT_PUBLIC_ACADEMY_URL` set (HOST mode), whereas Vercel production runs in PATH mode (`/academy/*`); PATH-mode routing is currently covered by unit tests (`routes.test.ts`, `hosts.test.ts`) and manual live checks rather than automated browser e2e.
- **Single flagship curriculum path in draft:** The published catalog contains one path (`build-with-ai`, 48 lessons); Modules 00–02 and reused lessons in 03 are written as drafts under technical review, while Modules 04–06 are labelled draft outlines.
- **Free-tier cold starts & dashboard-managed config:** Render and Neon free-tier services sleep when idle (requiring a short warm-up before demos), and deployment settings live in the Render/Vercel/Neon dashboards rather than committed `render.yaml`/`vercel.json` manifests.

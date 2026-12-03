# Deployment Guide — Frixel Academy

Frixel Academy is currently **pilot-stage, free, invitation-only, with no active learners**. This guide documents the deployed topology and build/release commands verified from the repository and live health checks.

---

## 1. Topology

```text
Browser (HTTPS)
  │
  ▼
Vercel — client/ (apps/web, Next.js 16)
  │  Serves Academy at /academy/* (PATH mode)
  │  Rewrites /api/v1/* ──► API_INTERNAL_URL (first-party cookie, no CORS)
  ▼
Render — api/ (apps/api, NestJS 12 Docker/Node service)
  │  /api/v1/health (liveness, 0 DB calls)
  │  /api/v1/ready  (readiness, SELECT 1)
  ▼
Neon — PostgreSQL 16 (schemas: identity, academy, platform, site)
```

Interim live URLs (verified via read-only `GET` on 2026-12-03):
- Web (Academy): `https://frixellabs.vercel.app/academy`
- API health / readiness: `https://frixel-api.onrender.com/api/v1/health`, `https://frixel-api.onrender.com/api/v1/ready`

---

## 2. `api/` (`apps/api` — NestJS + Prisma)

Defined in `apps/api/package.json` and `apps/api/Dockerfile` (multi-stage build from the repository root: `build`, `migrate`, `runtime`, non-root `USER node`, port `4000`).

| Step | Command | Notes |
|---|---|---|
| **Build** | `npm -w @frixel/api run build` | Runs `prisma generate && nest build`. In Docker (`build` stage), runs `npm ci -w @frixel/api --ignore-scripts` then `npm run build` so the `runtime` image needs no Prisma schema engine. |
| **Release / Migrate** | `npm -w @frixel/api run db:migrate:deploy` | Runs `prisma migrate deploy` (Docker `migrate` stage: `npx --no-install prisma migrate deploy`). **Never** run `prisma migrate dev` in production — `migrate dev` expects a shadow database, can generate drift/reset prompts, and is strictly for local development. |
| **Start** | `npm -w @frixel/api run start:prod` | Runs `node dist/main.js` (Docker `runtime` stage `CMD ["node", "dist/main.js"]`). |

### Health Endpoints (`apps/api/src/core/health/health.controller.ts`)
- **`GET /api/v1/health` (liveness):** Calls `health.check([])` with **zero database queries**, so orchestrator/platform probes do not keep Neon awake or restart a healthy API during a DB pause. Returns `{"status":"ok","info":{},"error":{},"details":{}}`.
- **`GET /api/v1/ready` (readiness):** Runs `SELECT 1` via Prisma to verify database connectivity without echoing driver errors. Returns `{"status":"ok","info":{"database":{"status":"up"}},"error":{},"details":{"database":{"status":"up"}}}`.

### Environment Variables (names only — see `apps/api/.env.example`)
| Variable | Purpose |
|---|---|
| `NODE_ENV` | Runtime mode (`production` in deployed containers). |
| `PORT` | HTTP listen port (default `4000`). |
| `LOG_LEVEL` | Pino log verbosity (`info` / `error`). |
| `DATABASE_URL` | PostgreSQL connection string for Prisma (Neon in production). |
| `ALLOWED_ORIGINS` | Comma-separated browser origins allowed by `CsrfGuard` for state-changing requests (`Secure` cookie flag is enforced whenever any origin is non-localhost). |
| `INVITE_BASE_URL` | Public Academy origin used to build invite links in `create-invite`. |
| `TRUST_PROXY_HOPS` | Reverse-proxy hop count for `X-Forwarded-For` (`1` behind Next.js rewrite / platform proxy). |
| `AUTH_THROTTLE_LIMIT` | Per-minute rate limit on credential routes (`@nestjs/throttler`). |
| `MFA_ENCRYPTION_KEY` | 32-byte base64 key encrypting staff TOTP secrets at rest (if unset, staff MFA endpoints return `503`). |
| `PRODUCT_ACADEMY_HEALTH_URL` | Optional URL pinged by the admin Products page for Academy health. |
| `PRODUCT_SITE_HEALTH_URL` | Optional URL pinged by the admin Products page for company site health. |

---

## 3. `client/` (`apps/web` — Next.js App Router)

Defined in `apps/web/package.json`, `apps/web/next.config.ts`, and `apps/web/.env.example`.

| Step | Command | Notes |
|---|---|---|
| **Build** | `npm -w web run build` | Runs `next build` (requires outbound HTTPS during build for `next/font/google`). |
| **Start** | `npm -w web run start` | Runs `next start` (handled automatically by Vercel). |

### Environment Variables (names only — see `apps/web/.env.example`)
| Variable | Build / Runtime | Purpose |
|---|---|---|
| `API_INTERNAL_URL` | **Build + Runtime** | Origin of the NestJS API as seen from the web server (never sent to browsers). Verified in `apps/web/next.config.ts`: `rewrites()` resolves `/api/v1/:path*` → `${API_INTERNAL_URL}/api/v1/:path*` at **build time**, and Server Components also read it at runtime. Changing it requires a rebuild. |
| `NEXT_PUBLIC_SITE_URL` | **Build** | Public origin of the company site (no trailing path). |
| `NEXT_PUBLIC_ACADEMY_URL` | **Build** | Controls routing mode (see below). |

### PATH Mode vs HOST Mode (`apps/web/src/config/hosts.ts`, `apps/web/src/proxy.ts`)
- **PATH mode (Vercel production default — `NEXT_PUBLIC_ACADEMY_URL` unset):** Academy public pages live under `/academy/*` on the main host (`https://frixellabs.vercel.app/academy`), and learner routes live at `/learn/*`, `/login`, `/invite/*`. No cross-host redirects.
- **HOST mode (`NEXT_PUBLIC_ACADEMY_URL` set — `next dev` & CI):** Academy runs on its own origin with clean URLs (`/`, `/paths/x`, `/request-access`), while `apps/web/src/proxy.ts` rewrites clean paths internally to `/academy/*` and redirects company-only routes to `NEXT_PUBLIC_SITE_URL` (`skipProxyUrlNormalize: true` in `next.config.ts` prevents cross-host redirect loops).

---

## 4. Content Publishing

Curriculum Markdown and YAML under `content/academy/` are published into PostgreSQL separately from schema migrations:
- **CLI command (from `apps/api` after `npm -w @frixel/api run build`):**
  - Dry run (validates and renders without a DB): `npm -w @frixel/api run cli -- publish-content --dir ../../content/academy --dry-run`
  - Publish: `npm -w @frixel/api run cli -- publish-content --dir ../../content/academy`
- **Automated workflow (`.github/workflows/academy-content.yml`):**
  - Pull requests touching `content/academy/**` or `apps/api/src/modules/academy/content/**` run the `--dry-run` job with no database or secrets.
  - Pushes to `main` touching those paths (or manual `workflow_dispatch`) publish to production using GitHub repository secret `NEON_DATABASE_URL`, recording each run in `academy.publish_runs`. It never runs schema migrations.

---

## 5. Issues Encountered & Resolved (from Git History)

| Symptom | Cause | Fix | Commit |
|---|---|---|---|
| Stale/dropped Postgres connections after Neon scaled compute to zero | Idle pool connections stayed open past Neon's idle suspend window | Closed idle pool connections before Neon scale-to-zero in `apps/api/src/core/database/prisma.service.ts` and added `health-no-db.e2e-spec.ts` to verify `/health` makes zero DB calls | `6a5807c` |
| Learner pages hit `429 Too Many Requests` during normal navigation | Auth rate limiting applied globally across auth routes, including `GET /auth/me` called on every page render | Scoped throttling to credential routes only | `62061f1` |
| Web Playwright CI failed on clean Academy URLs and un-onboarded redirects | `next build` in CI omitted `NEXT_PUBLIC_ACADEMY_URL` (building in PATH mode instead of HOST mode) and left the seeded learner un-onboarded | Set `NEXT_PUBLIC_ACADEMY_URL` at build/start time in `.github/workflows/ci.yml` and onboarded the seeded learner via API | `15ae20c` |

---

## 6. Known Operational Notes

- **Render free-tier cold start:** Render spins down idle web services. Live check on 2026-12-03 measured `29,345 ms` on a cold `GET /api/v1/health` vs `1,533 ms` once warm on `GET /api/v1/ready`.
- **Neon compute idle suspend:** Neon suspends idle PostgreSQL computes; `/api/v1/health` intentionally skips the DB so health checks do not block suspend, while the first `/api/v1/ready` or query wakes the compute.
- **Pre-demo warm-up:** Call `GET https://frixel-api.onrender.com/api/v1/health` then `GET https://frixel-api.onrender.com/api/v1/ready` ~2 minutes before a live demo or presentation.

---

## 7. Manual Dashboard Settings (No `render.yaml` / `vercel.json`)

There is no `render.yaml` or `vercel.json` in the repository; deployment configuration is managed directly in the Render, Vercel, and Neon dashboards. To reproduce a deployment, configure:

| Platform | Setting | Expected Configuration / Verification Status |
|---|---|---|
| **Render (`apps/api`)** | Build / Docker context | Repo root with `apps/api/Dockerfile` (`runtime` target), or Node build `npm -w @frixel/api run build` & start `npm -w @frixel/api run start:prod` — `UNVERIFIED` (dashboard-only). |
| **Render (`apps/api`)** | Health check path | `/api/v1/health` (liveness, zero DB calls) — `UNVERIFIED` (dashboard-only). |
| **Render (`apps/api`)** | Env vars | `NODE_ENV`, `PORT`, `LOG_LEVEL`, `DATABASE_URL`, `ALLOWED_ORIGINS`, `INVITE_BASE_URL`, `TRUST_PROXY_HOPS`, `AUTH_THROTTLE_LIMIT`, `MFA_ENCRYPTION_KEY` — values `UNVERIFIED` (dashboard-only). |
| **Vercel (`apps/web`)** | Root directory & commands | Root `apps/web` (with monorepo lockfile), build `next build`, Next.js framework preset — `UNVERIFIED` (dashboard-only). |
| **Vercel (`apps/web`)** | Env vars | `API_INTERNAL_URL` (Render API origin, set for Build + Runtime), `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_ACADEMY_URL` (unset for PATH mode `/academy`) — values `UNVERIFIED` (dashboard-only). |
| **Neon (PostgreSQL 16)** | Database & branch | Provisioned Postgres 16 database with migrations applied via `prisma migrate deploy` — dashboard plan/region `UNVERIFIED` (reachability verified via `/api/v1/ready` returning `200`). |
| **GitHub Actions** | Repository secret | `NEON_DATABASE_URL` used by `.github/workflows/academy-content.yml` — presence/value `UNVERIFIED` (dashboard-only). |

# ADR-0018: Admin UI lives in a separate `apps/admin` Next.js app

**Status:** Accepted (decided by Fred 2026-11-08, after an unattended first draft)
**Date:** 2026-11-08
**Amends:** [ADR-0003](0003-frontend-application-strategy.md) (adds a second frontend application); extends the host model of [ADR-0016](0016-academy-own-host.md)

## Context

Admin v1 ([brief](../04-product/admin/README.md)) needs a staff-only web console. Brief §4.1 offers two placements, both using ADR-0015's same-origin pattern:

- **(a)** a separate `apps/admin` Next.js app on its own host;
- **(b)** an `(admin)` route group in `apps/web`, served on a third host through `src/proxy.ts`.

ADR-0016 rejected a separate `apps/academy` because nothing measurable justified two deployments and a duplicated design system. That precedent has to be argued against honestly, not assumed away.

The criteria that actually govern a second frontend are in ADR-0003 ("Future frontend applications"). ADR-0009 governs service extraction on the backend; its security-isolation criterion (criterion 6, "separate administrative boundaries") is relevant by analogy, but the API is not being split here, only the UI.

## Decision

Create **`apps/admin`**, a separate Next.js 16 application, served at `admin.frixellabs.com` (config-driven; see "Host and local development"). Until the domain exists the interim hosts are `frixellabs.vercel.app` (site, Academy at `/academy`) and `frixel-api.onrender.com` (API).

### Why this clears the bar (and Academy did not)

| ADR-0003 criterion | Academy (ADR-0016) | Admin |
|---|---|---|
| Independent security boundary | No. Learners and marketing visitors are the same trust level | **Yes.** Highest-privilege surface: grants access, issues invites, changes roles |
| Materially different user population | No. Same public audience | **Yes.** Staff only, MFA-gated, a handful of people |
| Independent deployment | No | **Yes, mildly.** Admin can ship, roll back and hold secrets/CSP without touching the public site |
| Significantly different performance needs | No | No. Dense tables, authenticated, no SEO |

Two criteria are met for admin and none for Academy. The deciding factor is the security boundary: with option (b), every admin component, route and server action is built into, and deployed with, the public site's bundle and its environment variables. Option (a) keeps admin code, its CSP, and its secrets out of the public deployment. Isolating it later costs far more than starting separate.

### Trade-offs accepted

- **Cost of (a):** a second Vercel project and CI target; roughly 1-2 extra days of setup now; the admin app does not get `apps/web`'s components for free.
- **Design-system duplication.** `packages/*` is an empty placeholder and ADR-0003 says shared packages must be earned. `apps/admin` therefore takes its **design tokens** (colours, Inter/JetBrains Mono, spacing) from `apps/web/src/app/globals.css` by copying only the token block, and builds the small primitives it needs (`Button`, `Badge`, table, dialog) in its own `components/ui`. If the two apps drift, extracting `packages/ui` becomes justified; that would be its own ADR. No new UI library (TanStack Table, shadcn/ui) is added by this decision.
- **Same dependency set.** `apps/admin` uses the same `next`, `react`, `tailwindcss` and TypeScript versions as `apps/web`. It adds no runtime library that is not already in the lockfile.
- **Shared origin pattern, not shared code.** `apps/admin/next.config.ts` rewrites `/api/v1/*` to the API (ADR-0015); server components forward the session cookie over the internal URL.

### Host and local development

- The admin host comes from configuration, never from the request (`ADMIN_PUBLIC_URL`). Target: `admin.frixellabs.com`.
- The domain does not exist yet, so until then admin runs on its own local port (`http://admin.localhost:3001`) and on whatever preview URL the deployment gives it. `apps/admin` has no path mode: it is a separate app, so it needs no proxy routing.
- The session cookie is **host-only** (no `Domain`), exactly as ADR-0016 requires for the Academy, so a staff session never reaches `frixellabs.com` or `academy.frixellabs.com`.
- The admin origin is added to the API's `ALLOWED_ORIGINS` (configuration only; no change to the CSRF guard).
- The admin app sets a strict CSP, `X-Frame-Options: DENY` / `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, and `robots: noindex`.

## Alternatives Considered

1. **`(admin)` route group in `apps/web` on a third host (option b).** Cheapest and consistent with ADR-0016. Rejected because it puts the highest-privilege UI inside the public deployment and couples admin releases and secrets to the marketing site. Reversible in the other direction: if `apps/admin` proves too costly, its routes can move into `apps/web` as a folder move.
2. **`apps/admin` plus a `packages/ui` extraction now.** Rejected as premature: two consumers and no demonstrated drift yet.
3. **No web UI; keep the CLI.** Not an option; it is the problem Admin v1 solves.

## Consequences

Positive: admin code and secrets never ship in the public site; independent CSP and rollback; staff session cookie is isolated per host.
Negative: a second deployable; token/primitive duplication until `packages/ui` is justified; one more project to keep patched.
Reversal cost: **medium** (move the app's routes into `apps/web` and add a proxy rule).

## Review Conditions

Reconsider if `apps/web` and `apps/admin` primitives diverge visibly (extract `packages/ui`), if the admin surface grows beyond a handful of screens needing shared Academy components, or if the maintenance cost of two frontends becomes measurable.

## Related ADRs

ADR-0003, ADR-0009, ADR-0015, ADR-0016, ADR-0019

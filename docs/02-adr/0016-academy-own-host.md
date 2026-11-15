# ADR-0016: Academy on its own host via host-based routing in the primary Next.js app

**Status:** Accepted (decided by Fred 2026-11-06)
**Date:** 2026-11-06

## Context

Fred will serve Frixel Academy at its own host, `academy.frixellabs.com`, separate from the company site. [ADR-0003](0003-frontend-application-strategy.md) says to begin with one primary Next.js application, and [ADR-0009](0009-service-extraction-criteria.md) says to extract only on measurable need. The Academy (public pages, learner app, auth pages) already lives in `apps/web`; this ADR changes how it is addressed, not where the code lives.

## Decision

**One app, two hosts.** `apps/web` serves both `frixellabs.com` (the company site) and `academy.frixellabs.com` (the Academy). Both hosts come from configuration, never from the request.

- **Host routing in `src/proxy.ts`** (Next 16's replacement for middleware). The proxy compares the request `Host` header to the two configured hostnames only. Unknown hosts get the main site.
- **Two root layouts** (route groups): `(site)` for the company site and `(academy)` for the Academy, each with its own `<html>`, header, footer, metadata base, JSON-LD, sitemap and robots.
- **Internal folder layout (the simplest that works).** Academy public pages live under the internal prefix `/academy/*` and the learner/auth pages under `/learn`, `/login`, `/invite`. On the Academy host the proxy *rewrites* clean URLs to the internal ones (`/paths/x` -> `/academy/paths/x`, `/` -> `/academy`); `/learn`, `/login`, `/invite` need no rewrite. Because the internal paths are exactly the *path mode* URLs, the same files serve both modes without duplication.
- **Redirects (308), built from configuration:** main host `/academy*`, `/learn*`, `/login`, `/invite*` -> Academy host; Academy host `/services`, `/work/*`, `/company`, `/contact` -> main host. The Academy host also redirects a literal `/academy/...` to the clean URL so each page has one canonical address.
- **Path mode fallback.** If `NEXT_PUBLIC_ACADEMY_URL` is unset, the Academy is served at `/academy/*` on the main host, learner routes keep their paths, and no host redirects apply. All links are produced by `siteHref()` / `academyHref()` so no other code knows which mode is active.
- **Session cookie is host-only** (no `Domain` attribute) on the Academy host, so it is never sent to the main site. The API's CSRF Origin allow-list (ADR-0015) is read from `ALLOWED_ORIGINS` and includes the Academy origin. The `/api/v1/*` rewrite works on both hosts, so the browser stays same-origin on each.

## Alternatives considered

1. **Separate `apps/academy`.** Rejected for now: two deployments and a duplicated design system, against ADR-0003, with no measurable benefit yet.
2. **Path only (`/academy`).** Rejected: Fred wants a subdomain. Kept as the fallback "path mode".
3. **Cookie `Domain=.frixellabs.com`.** Rejected: it would send the learner session to the marketing site and any future subdomain.

## Consequences

- Positive: independent branding, metadata and SEO for the Academy; one codebase, build and deployment; clean URLs.
- Negative: `NEXT_PUBLIC_*` URLs and the API rewrite are resolved **at build time**, so changing a host needs a rebuild; local development needs `academy.localhost` (works in Chromium and Firefox; Safari may need an `/etc/hosts` entry); the proxy now runs on more paths.
- Neutral: `/academy/*` still exists internally; on the Academy host it redirects to the clean URL.

## Review conditions / reversal

Extract to `apps/academy` when the [ADR-0009](0009-service-extraction-criteria.md) criteria are met (independent deployment cadence, scaling or ownership). Because links go through the helpers and routes already live in their own group, the move is mostly a folder move plus changing the helper's base.

## Related ADRs

ADR-0003, ADR-0009, ADR-0014 (cookie), ADR-0015 (web <-> API)

## Amendment, 2026-11-15: old learner addresses

`/learn/plan`, `/learn/session/new` and `/learn/courses/:course/:lesson` moved into `/learn/study/...` (see ADR-0015 amendment). The old addresses answer 308, query kept (the browser keeps the `#fragment`), in path mode and host mode, from the old pages themselves (`legacyLearnerRedirect`, `apps/web/src/lib/legacy-redirects.ts`). The intended home for these redirects is `proxy.ts` before the login gate; the page-level redirects are in place until that move is made. This note adds to the decision above; it does not replace it.

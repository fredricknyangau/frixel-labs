# ADR-0015: Web ↔ API Integration

**Status:** Accepted (decided by Fred 2026-11-06; implementation by agent, pending review)
**Date:** 2026-11-06

## Context

The Next.js app (`apps/web`) and the NestJS API (`apps/api`) are separate processes. Authentication uses a cookie session (ADR-0014). The browser must never talk to PostgreSQL, and CORS must not be relied upon as a CSRF defence (`docs/01-architecture/10-security-architecture.md` §18).

## Decision

- **Same origin.** Next.js **rewrites** `/api/v1/*` to the NestJS server. The browser only ever calls its own origin, so there is no CORS configuration and the session cookie is first-party.
- **Server components** call the API over an **internal URL** (environment-configured) and **forward the session cookie** from the incoming request. They never expose that URL or the cookie to client code.
- **CSRF** for cookie-authenticated unsafe methods (POST, PUT, PATCH, DELETE), enforced by one **global Nest guard**: (1) `SameSite=Lax` cookie, (2) the `Origin` (or `Referer`) host must match the request `Host`/configured public origin, and (3) a required **`X-Frixel-Request: 1`** header, which a cross-site form cannot set and a cross-origin script cannot set without a CORS preflight the API does not grant.
- Route protection for `/learn/*` happens **on the server** in Next.js (redirect to `/login?next=…`, same-site paths only), and again in the API for every resource.

## Alternatives Considered

- **CORS + bearer tokens in JS:** exposes tokens to XSS, more moving parts.
- **Double-submit CSRF token:** workable; the header + Origin check is simpler and stateless for a same-origin SPA-style client.
- **Next.js as a pass-through BFF for every call:** more code, no benefit over rewrites.

## Consequences

Positive: no CORS surface; one origin; simple cookie handling.
Negative: the rewrite target must be configured per environment; server-to-API calls need explicit cookie forwarding; GET requests must never change state.

## Review Conditions

Reconsider if a mobile client, third-party API consumers, or a separate API domain is introduced.

## Related ADRs

ADR-0003, ADR-0006, ADR-0007, ADR-0011, ADR-0014

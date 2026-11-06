# ADR-0014: Authentication Implementation

**Status:** Accepted (decided by Fred 2026-11-06; implementation by agent, pending review)
**Date:** 2026-11-06
**Refines:** [ADR-0006](0006-authentication-and-authorization-model.md)

## Context

ADR-0006 requires server-side identity verification and authorisation with controlled sessions, without fixing the mechanism. The Academy pilot has a handful of invited learners, no email infrastructure, and no need for self-service sign-up.

## Decision

- **Invite-only accounts.** No self-registration and no email in v1. An operator creates an invite with the CLI; the learner receives the link out of band.
- **Invite tokens:** 256-bit random, **single-use**, **72-hour** expiry, stored only as a SHA-256 hash. Acceptance sets the password and consumes the invite via a conditional update (`WHERE used_at IS NULL AND expires_at > now()`), checking that exactly one row changed.
- **Passwords:** **argon2id** (library defaults reviewed against current OWASP guidance; parameters recorded in code). Minimum length enforced server-side; the password is never logged.
- **Sessions:** server-side in PostgreSQL. The browser holds a random **256-bit token**; the database stores its **SHA-256**. **14-day sliding** and **30-day absolute** expiry. The session is **rotated on login** and **invalidated on logout**.
- **Cookie:** `HttpOnly`, `Secure` (except on localhost), `SameSite=Lax`, `Path=/`.
- **Brute-force protection:** per-account and per-IP failure counters in PostgreSQL with **exponential lockout**, plus `@nestjs/throttler` on auth routes. Login failures return one generic error so accounts cannot be enumerated.
- **Authorisation:** roles `learner | instructor | admin` in `UserRole` (CHECK-constrained); `SessionGuard` + `RolesGuard` in Identity's public interface. Resource access (enrolment) is checked in Academy services, never only in the UI.

## Alternatives Considered

- **JWT access tokens:** harder to revoke and rotate; ADR-0006 prefers server-managed sessions for browser apps.
- **External identity provider:** appropriate later; unnecessary dependency and cost for a closed pilot.
- **Redis sessions/rate limits:** not justified (AGENTS.md §4); PostgreSQL suffices at this scale.

## Consequences

Positive: revocable sessions, no secrets in browser JS, no email dependency.
Negative: no password reset or email verification in v1 (operator re-invites); throttler state in memory resets on restart (database counters back it); no MFA.

## Review Conditions

Reconsider when self-registration, password reset by email, SSO/MFA, multiple API instances (throttler store), or non-pilot scale is needed.

## Related ADRs

ADR-0006, ADR-0011, ADR-0012, ADR-0015

# Frixel Admin v1: Build Brief

> **Superseded for new work by [Admin v2](v2/README.md) (2026-11-11).** v1 shipped as PRs #5 to #9; this brief stays as the record of v1 decisions.

**Status:** Proposed (design approved for build planning by Fred, 2026-11-08; architecture decisions below still need ADRs)
**Owner:** Fred
**Related:** [ADR-0006](../../02-adr/0006-authentication-and-authorization-model.md), [ADR-0011](../../02-adr/0011-backend-framework-nestjs.md), [ADR-0012](../../02-adr/0012-data-access-prisma.md), [ADR-0014](../../02-adr/0014-authentication-implementation.md), [ADR-0015](../../02-adr/0015-web-api-integration.md), [ADR-0016](../../02-adr/0016-academy-own-host.md), [ADR-0017](../../02-adr/0017-learner-data-exposure.md)
**Prototype:** [`prototype/`](prototype/README.md)
**Build prompt:** [`build-prompt.md`](build-prompt.md)

## 1. Purpose

Replace the operator CLI with a web admin for what Frixel actually runs today: the Academy pilot, the people with access, and an honest registry of products. It is an operations console, not a control plane for products that do not exist yet.

## 2. What exists today (verified in the repo, 2026-11-08)

| Area | Current state |
|---|---|
| Roles | `identity.user_roles.role` CHECK `learner \| instructor \| admin`; `SessionGuard` + `RolesGuard` (ADR-0014) |
| Sessions | Server-side, SHA-256 token hash, 14-day sliding / 30-day absolute, host-only cookie, `SameSite=Lax` |
| Invites | `identity.invites`: single-use, **72-hour** expiry, role on the invite, partial unique index for one open invite per email |
| Access requests | `academy.access_requests` is a request log only: **no decision state**. Decisions happen by hand via the CLI |
| Course access | `AccessAdminService.grant / revoke` (CLI only) |
| Audit | **None.** No audit table exists |
| Email | **None.** ADR-0014: no email in v1; invite links are shared out of band |
| Operator CLI | `create-invite`, `list-users`, `grant-access`, `revoke-access`, `list-access-requests`, `export-access-requests`, `list-submissions`, `review-submission`, `record-defense`, `seed-capstone`, `publish-content`, `migrate-status` |

The admin v1 backlog is the CLI's operator commands, plus audit and staff MFA.

## 3. v1 scope

| Screen | Replaces | Notes |
|---|---|---|
| Overview | `list-access-requests` (partly) | Work queues: pending requests, invites expiring within 24 h, failed emails (after Resend), submissions awaiting review |
| Academy · Access requests | `list-access-requests`, `export-access-requests` | Approve / reject with reason. Needs decision state (§5) |
| Academy · Invites | `create-invite` | Create, revoke, reissue. 72-hour expiry. Until email ships, the link is shown once to copy, exactly as the CLI does |
| Academy · Learners | `list-users`, `grant-access`, `revoke-access` | Enrolment and progress only. **Never** journal, sessions, notes or preferences (ADR-0017) |
| Academy · Submissions | `list-submissions`, `review-submission`, `record-defense` | **Not in the prototype yet**; follow the same table + detail pattern |
| Team & access | `list-users` (staff) | Staff, roles, MFA status, own sessions |
| Audit log | (new) | Every admin mutation, append-only |
| Products / Brand | (new) | Typed registry config + read-only brand reference |
| Leads | (new) | Ships only when the contact form persists requests |

Out of v1: impersonation, payments, CMS, analytics, per-tenant admin, content publishing (`publish-content` stays CLI under ADR-0013).

## 4. Architecture decisions to record before building

1. **Where the admin UI lives.** Two options, both consistent with ADR-0015's same-origin pattern:
   - **(a) `apps/admin`**, a separate Next.js app on its own host. Separate Vercel project, env vars, CSP and deploys; no admin code in the public deployment. Needs an ADR-0003 amendment.
   - **(b) an `(admin)` route group in `apps/web`** served on a third host via `src/proxy.ts`, extending ADR-0016. Less setup, shared components, one deployment.
   - **Recommendation: (a)**, because admin is the highest-privilege surface and deploy/secret isolation is cheap now and expensive to retrofit. Fred decides; record it as a new ADR.
2. **Staff authentication.** Reuse Identity sessions; do not build a second auth system. Add: TOTP MFA required for `admin` and `instructor` roles, a shorter idle timeout for staff sessions (proposed 30 min idle, 12 h absolute), and step-up (fresh TOTP within 10 min) for role changes and suspensions. Refines ADR-0014; needs an ADR or ADR-0014 amendment.
3. **Authorization.** Keep the existing roles. Map role to permissions in code in Identity's domain (`academy.requests:write`, `academy.submissions:review`, …); controllers declare permissions via a decorator checked by a guard. No permissions tables in v1.
4. **Audit.** A new `platform` module and Postgres schema with an append-only `platform.audit_events` table, written in the same transaction as the change. The app's DB role gets `INSERT, SELECT` only. If migrations and the app share one Neon role, this guarantee needs a second role first.

## 5. Data changes (proposed; reviewed SQL per ADR-0012)

- `academy.access_request_decisions` (append-only, one row per decision) **or** decision columns on `access_requests` with a CHECK that decided rows carry `decided_by` and `decided_at`. Prefer the separate table: the request log stays immutable, matching ADR-0017's minimal-data stance.
- Approving locks the request row (`SELECT … FOR UPDATE` via `$queryRaw`) and inserts the decision only if none exists, so two admins cannot both approve. The second gets `409 already_decided`.
- `identity.mfa_factors` (TOTP secret encrypted at rest, enrolled_at, last_used_step for replay protection) and hashed recovery codes.
- `platform.audit_events` (actor, session, action, target type and id, redacted before/after JSON, reason, request id, IP, created_at) with a keyset index on `(created_at DESC, id DESC)`.

## 6. Constraints that must hold

- Backend is the authority: every admin route has a permission check in the API, not just a hidden button.
- ADR-0017: no staff endpoint returns journal entries, study sessions, focus blocks, notes, preferences, method trials or reflection responses. Learner admin views show identity, enrolment, progress and submissions only.
- Approving a request does not auto-grant course access until Fred decides the flow (see §8).
- Invite tokens are never stored raw, logged, or written to the audit log.
- Every destructive action requires a reason, which goes into the audit row.

## 7. UI direction

Matches the website brand: `#000000` canvas, charcoal borders, `#C6F115` accent reserved for primary actions and focus, Inter for UI and JetBrains Mono for IDs and timestamps, dense tables, status as text plus colour. Server Components by default; Client Components only for tables, dialogs and forms. Reuse `apps/web` conventions (Tailwind v4, existing `components/ui`). Adding TanStack Table, shadcn/ui or any new UI library needs Fred's approval first (AGENTS.md §5, §8).

## 8. Open questions for Fred

1. Admin placement: `apps/admin` (recommended) or `(admin)` in `apps/web`?
2. On approval, should the invite also carry the requested course so access is granted automatically on acceptance?
3. Does `instructor` get submission review and defense recording, while only `admin` manages access and staff?
4. Admin host name once the domain is bought (proposed `admin.frixellabs.com`).

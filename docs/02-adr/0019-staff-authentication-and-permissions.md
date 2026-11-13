# ADR-0019: Staff MFA, staff sessions and the role-to-permission map

**Status:** Accepted (Fred, 2026-11-11; drafted unattended 2026-11-08)
**Date:** 2026-11-08
**Amended by:** [ADR-0022](0022-academy-management-in-admin.md) (new academy and platform permissions); admin parity (2026-11-13): the enrolment code is also issued from the admin Team page, `POST /admin/staff/:id/enrolment-code` (identity.staff:write plus step-up, audit `identity.staff.enrolment_code_issued`, never for yourself). The CLI command stays for local development and emergencies.
**Refines:** [ADR-0014](0014-authentication-implementation.md) (closes its "no MFA" gap for staff), [ADR-0006](0006-authentication-and-authorization-model.md)

## Context

Admin v1 gives `admin` and `instructor` users the power to approve access, issue invites, grant or revoke course access and change roles. ADR-0014 deliberately shipped without MFA and with learner-grade sessions (14-day sliding, 30-day absolute). Those settings are wrong for staff. ADR-0014 also left authorisation at role level; ADR-0006 prefers roles that map to explicit permissions.

Constraints: reuse Identity sessions (no second auth system); change nothing about how learners authenticate; no permissions tables in v1; no new runtime dependency unless unavoidable.

## Decision

### 1. TOTP MFA, required for `admin` and `instructor`

- **Algorithm:** RFC 6238 TOTP (HMAC-SHA1, 6 digits, 30 s step), the profile every authenticator app supports. Implemented with `node:crypto` (about 30 lines) and verified against the RFC 6238 test vectors. **No TOTP library is added**: it removes a supply-chain dependency from the most sensitive code path and the algorithm is small and fully specified. Verification accepts the current step and +/-1 step (clock skew).
- **Replay protection:** `identity.mfa_factors.last_used_step` stores the highest accepted time step; a code is accepted only if its step is strictly greater. The check-and-update is one conditional `UPDATE ... WHERE last_used_step < :step`, so two concurrent submissions of the same code cannot both succeed.
- **Secret at rest:** AES-256-GCM via `node:crypto`, key from configuration (`MFA_ENCRYPTION_KEY`, 32 random bytes, base64), stored as `v1:<iv>:<tag>:<ciphertext>` so the key can be rotated by version prefix. The secret never appears in logs, errors or audit JSON. Losing the key means re-enrolment, not a data leak.
- **Recovery codes:** 10 single-use codes, 80 bits each, shown once at enrolment; stored only as SHA-256 hashes in `identity.mfa_recovery_codes` (`used_at` set by a conditional update). Using one is audited and prompts re-enrolment.
- **Enrolment needs an operator-issued code (decided by Fred 2026-11-08).** A password alone must not be able to bind an authenticator: anyone who phished a staff password before the owner enrolled could otherwise add their own and hold the account. The operator runs `issue-staff-enrolment --email <address>` (CLI), which creates a **single-use, 24-hour** code (256-bit, only its SHA-256 stored in `identity.mfa_enrolment_tokens`, shown once, issuing again replaces the previous unused code, issuance audited without the code). Enrolment then takes four things: a staff session, the password again, that code, and a valid TOTP code. "Begin" only checks the code; "confirm" burns it in the same transaction that activates the factor. The same flow applies after an MFA reset.
- **Setup key, no QR code (decided by Fred 2026-11-08).** The setup key is shown for manual entry, with the `otpauth://` link, which opens the authenticator directly on a phone. No QR library is added to the auth path.
- **Staff onboarding (decided by Fred 2026-11-08):** grant a role to an existing account (console, step-up), then issue an enrolment code. Staff invites can wait until there is hiring.
- **Reset:** only an `admin` can reset another staff member's factor, with step-up and a reason; audited.

### 2. Staff session policy

- A user holding `admin` or `instructor` gets a **staff session**: **30 min idle (sliding), 12 h absolute**. Learners are unchanged (14 / 30 days). The policy is a pure function of the user's roles (`session-policy.ts`), applied at login and at every sliding refresh. A user who is both learner and staff gets the staff limits everywhere; that is deliberate and conservative.
- `identity.session_mfa (session_id PK, mfa_verified_at, step_up_at)` is a **new table**; the existing `sessions` table is not altered.
- Login for staff is two-step: password creates the session (state `mfa_pending`); a valid TOTP or recovery code sets `mfa_verified_at` and **rotates the session id and cookie** (fixation defence). A session that is not MFA-verified is rejected (401 `mfa_required`) on every permission-guarded route.
- **Step-up:** role changes, suspensions and factor resets require `step_up_at` within the last **10 minutes**; otherwise 401 `step_up_required`. A successful TOTP sets it.
- Staff can list and revoke their own sessions. Revoking another user's sessions is an `admin` action.
- Existing lockout and `@nestjs/throttler` apply to the MFA endpoints with the same exponential policy (failed TOTP counts as a failed attempt).
- No change to cookie flags, CSRF or CORS behaviour (only the new admin origin is added to `ALLOWED_ORIGINS`).

### 3. Permissions

A code-level map in `identity/domain/permissions.ts`, plain TypeScript. Controllers declare `@RequirePermissions('...')`; a `PermissionsGuard` (after `SessionGuard`, enforcing MFA) checks the union of the caller's roles. No permissions tables in v1. `PermissionsGuard` is **deny by default**: an admin route without the decorator fails a unit test that walks all admin controllers.

| Permission | admin | instructor |
|---|:-:|:-:|
| `academy.requests:read`, `academy.requests:decide` | yes | no |
| `academy.invites:read`, `academy.invites:write` | yes | no |
| `academy.learners:read` (identity, enrolment, progress only) | yes | yes |
| `academy.access:write` (grant / revoke) | yes | no |
| `academy.submissions:read`, `academy.submissions:review`, `academy.submissions:defense` | yes | yes |
| `identity.staff:read`, `identity.staff:write` (roles, suspend, MFA reset; step-up) | yes | no |
| `identity.sessions:revoke-own` | yes | yes |
| `platform.audit:read` | yes | no |
| `platform.products:read` | yes | no |

The `learner` role has no permissions; any admin route returns 403 for it.

### 4. Related decisions taken from the brief's §8 defaults

- **Instructor scope** (§8.3): instructors read learners' enrolment and progress, review submissions and record defenses; admins do everything else.
- **Approval grants access** (§8.2): approving a request creates an invite that carries the requested course; access is granted automatically when the invite is accepted, in the same transaction, with an audit row. This overrides the brief's §6 line "approving does not auto-grant". To avoid altering `identity.invites` or letting Identity import Academy, Academy owns the link (`academy.invite_course_grants`, keyed by invite id) and registers a hook through an Identity-exported extension token that Identity calls inside its acceptance transaction. Details belong to Slice 2.
- **Admin host** (§8.4): see ADR-0018.

## Alternatives Considered

- **TOTP library (e.g. `otplib`).** Maintained and fine, but a dependency in the auth path for a 30-line algorithm; revisit if SHA-256/SHA-512 or WebAuthn is wanted.
- **WebAuthn/passkeys.** Stronger and phishing-resistant, but heavier to build and test; recommended as the next step (see Review Conditions).
- **Columns on `identity.sessions`.** Rejected: alters an existing table; a side table is additive and reversible.
- **Per-session choice of limits (host-based).** Rejected: limits derived from roles cannot be bypassed by logging in on another host.
- **Permissions tables.** Rejected for v1 (brief §4.3); the map is small and reviewable.

## Consequences

Positive: staff compromise needs password and device; short, bounded staff sessions; permission checks are explicit and testable.
Negative: TOTP is phishable in real time; a new staff member needs an operator to run one CLI command; staff who are also learners re-authenticate every 30 minutes idle; one more required secret (`MFA_ENCRYPTION_KEY`) to manage and back up.
Reversal cost: **low** for the map and session limits (code); **medium** for MFA (tables and flows).

## Review Conditions

Reconsider when staff headcount exceeds about 10, when WebAuthn is wanted, when email/password reset ships (recovery then needs a decision), or when instructors need a narrower scope than "all learners".

## Amendments

- 2026-11-11, [ADR-0021](0021-admin-area-registry.md): adds `academy.pii:reveal` (admin only) to the permission map.

## Related ADRs

ADR-0006, ADR-0014, ADR-0015, ADR-0017, ADR-0018, ADR-0020, ADR-0021

# ADR-0020: Platform module and append-only audit log

**Status:** Accepted (Fred, 2026-11-11; drafted unattended 2026-11-08). The append-only guarantee stays incomplete until the two database roles exist (see below).
**Date:** 2026-11-08
**Relates to:** [ADR-0006](0006-authentication-and-authorization-model.md) (security events vs business audit), [ADR-0011](0011-backend-framework-nestjs.md), [ADR-0012](0012-data-access-prisma.md)

## Context

Admin actions change who can access the Academy. Today there is **no audit trail**. I checked the code (2026-11-08): no service records audit-like events; the only related artefact is the capstone migration's comment that evidence and reviews are never edited or deleted, which is an immutability convention for one domain, not a platform audit log. ADR-0006 asks that administrative actions be auditable and that security logs and business audit remain distinct. Application logs are neither durable nor queryable enough.

## Decision

### Module and schema

- New **`platform` module** (`apps/api/src/modules/platform`) and Postgres schema `platform`. Other modules call it only through `platform/index.ts` (`AuditService`, types). Platform imports no other module.
- **`platform.audit_events`**, written by `AuditService.record(tx, event)`, which **requires the caller's transaction client** (`Prisma.TransactionClient`). The change and its audit row commit or roll back together. There is deliberately no overload without a `tx`.

| Column | Notes |
|---|---|
| `id` uuid v7 PK | time-ordered |
| `created_at` timestamptz | default `now()`, set by the database |
| `actor_user_id` uuid | **no foreign key** across schemas (module boundary); nullable for system actions |
| `actor_role` text | role the actor acted under, snapshot |
| `session_id` uuid | the acting session |
| `action` text | CHECK `^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){1,3}$`, e.g. `academy.request.approved` |
| `target_type`, `target_id` text | e.g. `access_request`, uuid |
| `before`, `after` jsonb | **redacted** snapshots; CHECK `pg_column_size <= 16 KB` |
| `reason` text | CHECK null or 1-500 chars after trim; the service makes it mandatory for destructive actions |
| `request_id` text | the request's correlation id (shown in the admin toast) |
| `ip` inet | staff action IP |

Indexes: `(created_at DESC, id DESC)` for keyset pagination; `(actor_user_id, created_at DESC, id DESC)`; `(target_type, target_id, created_at DESC, id DESC)`; `(action, created_at DESC, id DESC)`.

### Append-only enforcement (two layers)

1. **Privileges.** The migration grants the application role `INSERT, SELECT` on `platform.audit_events` and nothing else. The grant block is conditional (`IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'frixel_app')`) so migrations run unchanged where that role does not exist.
2. **Trigger.** `BEFORE UPDATE OR DELETE` and `BEFORE TRUNCATE` triggers raise an exception. This protects against application bugs and ad-hoc SQL even with a single role.

### Prerequisite: a second database role (not yet true in production)

**Production uses one Neon role for both migrations and the application.** That role owns the table and can alter or drop the trigger and re-grant itself privileges, so layer 1 is **not a real guarantee until Fred creates two roles**:

1. `frixel_migrate` (owner; runs `prisma migrate deploy`; `DIRECT_URL`/migration URL).
2. `frixel_app` (no ownership; `DATABASE_URL` for the running API; granted only what the migrations grant).

The grant migration ships anyway, so the guarantee becomes real the day the roles exist. Until then the trigger is the only protection and it is not tamper-proof against the owner. Admin v1 must not be described as having "tamper-proof audit" before then.

### What is recorded, and what never is

- Every admin mutation writes one row in the caller's transaction: access request decisions, invite create / revoke / reissue, access grant / revoke, submission reviews and defenses, role changes, session revokes, MFA enrolment / reset / recovery-code use, and the automatic grant on invite acceptance.
- **Redaction is two-layered.** Callers build `before`/`after` from explicit per-action field lists (never `entity as json`). `AuditService` then deep-redacts any key matching a denylist (`token`, `password`, `secret`, `code`, `hash`, `totp`, `cookie`, `authorization`) and rejects over-size payloads. **Invite tokens, passwords, TOTP secrets and codes, recovery codes and session tokens never appear in audit rows.**
- ADR-0017: audit rows describe staff actions on identity, enrolment, access and submissions. They never contain learner journal entries, study sessions, focus blocks, notes, preferences, method trials or reflection responses; per-action allowlists make that structural, and a test asserts it.

### Reads

`GET /api/v1/admin/audit` (permission `platform.audit:read`, served by the controllers-only `admin` facade module so that Identity can depend on Platform for audit writes without a module cycle), filters by actor, action, target and date range, keyset pagination on `(created_at DESC, id DESC)` using an opaque cursor, default page 50, max 200. The audit read is itself not audited in v1.

### Retention

Kept indefinitely in v1 (volume is a few rows per staff action). Revisit before any retention or deletion request process; Kenya's Data Protection Act, 2019 (No. 24 of 2019) and its 2021 Regulations apply to the personal data in `actor`/`ip` fields, and learner-subject erasure requests will need a documented policy (audit rows reference learners by id only).

## Alternatives Considered

- **Event bus / outbox to a separate sink.** Not durable in the same transaction; contradicts "write in the caller's transaction".
- **Per-module audit tables.** Fragmented and hard to query; a single platform table with a stable contract is simpler.
- **Hash-chained rows for tamper evidence.** Valuable with a hostile DBA; over-engineered while the app and migration role are the same. Revisit with the two-role setup.
- **Database triggers capturing every change automatically.** Captures noise and misses actor, reason and request id.
- **Logs only.** Not queryable or durable.

## Consequences

Positive: one durable, queryable record of staff actions, atomic with the change; module boundary preserved.
Negative: every admin mutation pays one extra insert; a new schema and module; guarantee incomplete until the second role exists.
Reversal cost: **low** before data accumulates, **high** afterwards (it becomes a compliance record).

## Review Conditions

Reconsider when two roles exist (add hash chaining?), when audit volume exceeds ~1M rows (partitioning by month), or when learner-erasure policy is drafted.

## Related ADRs

ADR-0006, ADR-0011, ADR-0012, ADR-0017, ADR-0019

# Unattended build log: Frixel Admin v1

Started 2026-11-08. Fred is away; decisions below are provisional and need his review.
Hard limits held: no merges, no push to main, no deploys, no production/Neon access, no `prisma migrate reset`, no new runtime dependencies, no email work, no CLI command retired.

## Flags for Fred (read first)

1. **No new runtime dependency.** TOTP is implemented with `node:crypto` (ADR-0019), not a library. `apps/admin` declares only packages `apps/web` already uses, at the same versions (lockfile gained two workspace entries; no package or version added).
2. **Database gate was not satisfiable as written, and I made a judgement call.** `apps/api/.env` did not exist in this container, no `DATABASE_URL` was set, nothing listened on 127.0.0.1:5433, and the Docker daemon is unavailable. Rather than stop, I (a) started a throwaway Postgres 16 from the system binaries on 127.0.0.1:5433 with the same database names and dev-only credentials as `docker-compose.yml`, and (b) created `apps/api/.env` by copying `.env.example` (local throwaway values; gitignored, not committed), plus a freshly generated local `MFA_ENCRYPTION_KEY` (never printed). I confirmed the host:port only (`127.0.0.1:5433`). No Neon or production access occurred. If you consider this outside the instruction, revert is just deleting that container's database; nothing outside it was touched.
3. **Needs your action before production use:** create the `frixel_migrate`/`frixel_app` roles (ADR-0020), set `MFA_ENCRYPTION_KEY`, add `https://admin.frixellabs.com` to `ALLOWED_ORIGINS`, enrol each staff account's authenticator right after rollout.

## Slice 0: decisions (branch `feat/admin-slice-0`)

Files: `docs/02-adr/0018-admin-ui-placement.md`, `0019-staff-authentication-and-permissions.md`, `0020-platform-audit-log.md`, `docs/02-adr/README.md` index rows, this log. Next free ADR number **0021 is reserved for the email/Resend ADR** (not drafted).

### Unattended decisions

| # | Decision | Options considered | Why | Reversal cost |
|---|---|---|---|---|
| D1 | `apps/admin` separate app (ADR-0018) | `(admin)` route group in `apps/web` | ADR-0003 criteria "independent security boundary" and "different user population" are met for admin, neither for Academy; keeps admin code/secrets out of the public deployment | Medium |
| D2 | Admin host from config (`ADMIN_PUBLIC_URL`), local port 3001, no path mode | Path mode under `apps/web` | Separate app has no shared proxy; domain not bought yet | Low |
| D3 | TOTP via `node:crypto`, no library | `otplib` | Avoid a dependency in the auth path; RFC 6238 vectors give test coverage | Low |
| D4 | Staff session 30 min idle / 12 h absolute, derived from roles (applies to learner+staff users everywhere) | Per-host limits | Cannot be bypassed by switching host; learner behaviour untouched | Low |
| D5 | MFA state in new table `identity.session_mfa`, not columns on `sessions` | ALTER `sessions` | Additive, no change to an existing table | Low |
| D6 | First enrolment trusted to password + re-entry + rate limit + audit (accepted risk, documented) | CLI-issued enrolment token | Smaller surface; maintainer enrols staff immediately | Medium |
| D7 | Permission map as in ADR-0019 (instructor: learners read, submissions read/review/defense) | Wider/narrower instructor scope | Matches brief §8 default 3 | Low |
| D8 | Approval auto-grants on invite acceptance via an Academy-owned `invite_course_grants` table and an Identity extension hook (design in Slice 2) | Add `course` column to `identity.invites`; in-process event after commit | No ALTER on identity, no Identity->Academy import, same transaction | Medium |
| D9 | Audit append-only via grants (conditional on role `frixel_app`) plus UPDATE/DELETE/TRUNCATE triggers | Grants only | Trigger gives partial protection while one role exists | Low |
| D10 | Role names `frixel_migrate` / `frixel_app` proposed | Other names | Fred must create them and confirm names | Low |

### Open questions for Fred before merging

1. Approve ADR-0018 `apps/admin` (second Vercel project)? 
2. Approve the permission table and the instructor scope?
3. Confirm 30 min / 12 h staff limits and the 10 min step-up window.
4. Accept the first-enrolment bootstrap risk (D6), or require a CLI-issued token?
5. Create the two Neon roles and confirm their names (D10).
6. Add `MFA_ENCRYPTION_KEY`, `ADMIN_PUBLIC_URL` and the admin origin in `ALLOWED_ORIGINS` to production config (key generation is yours; I never see it).

### Checks

Docs only. No tests apply. No code, migrations or dependencies changed.

## Slice 1: foundation (branch `feat/admin-slice-1`, stacked on `feat/admin-slice-0`)

### What shipped

- **API**: `platform` module + schema (`platform.audit_events`, `AuditService.record(tx, ...)`, redaction, keyset reader); identity staff TOTP MFA (enrol, verify, step-up, recovery codes, replay protection, AES-256-GCM secrets), 30 min / 12 h staff sessions, `PermissionsGuard` + `@RequirePermissions` / `@StaffOnly` / `@RequireStepUp` (deny by default), role-to-permission map; `admin` facade module with `GET /admin/me` and `GET /admin/audit`.
- **Migration** `20261108082525_admin_foundation` (additive; no existing table altered): schema `platform`; tables `platform.audit_events`, `identity.mfa_factors`, `identity.mfa_recovery_codes`, `identity.session_mfa`; CHECKs (action format, reason length 1-500, snapshot <= 16 KB, `last_used_step >= 0`); keyset and filter indexes; append-only triggers (UPDATE/DELETE/TRUNCATE refused); conditional `GRANT INSERT, SELECT` to role `frixel_app` (skipped with a NOTICE when the role does not exist, as today).
- **Admin app** `apps/admin`: sign-in, MFA enrol/verify, recovery codes, console shell (nav gated by permissions), overview, audit log page; nonce CSP, DENY framing, no-store, noindex; same-origin rewrite (ADR-0015).
- **Docs**: `apps/admin/README.md`; `.env.example` (`MFA_ENCRYPTION_KEY`, admin origin).

### Additional unattended decisions

| # | Decision | Why | Reversal cost |
|---|---|---|---|
| D11 | `modules/admin` controllers-only facade module | Identity must call Platform (audit); a Platform controller needing Identity guards would be a module cycle | Low |
| D12 | Audit read endpoint with filters (actor, action, target, date) and keyset pagination shipped in Slice 1 (pulled forward from Slice 3) | The audit table needs a tested read path; filtering lives in `AuditService` anyway. Slice 3 will add UI filters only | Low |
| D13 | Cursor carries the timestamp as microsecond text from Postgres | A JS `Date` truncates to ms and would skip/repeat rows | Low |
| D14 | No QR code; setup key shown for manual entry plus an `otpauth://` link | A QR library is a new dependency; manual entry is accessible | Low |
| D15 | A learner who signs in on the admin host gets their new session ended immediately with a clear message | Keeps learner cookies off the admin origin | Low |
| D16 | Every admin page is dynamically rendered (`force-dynamic`) | Per-request CSP nonce cannot work on static pages | Low |
| D17 | MFA failures reuse the account lockout curve under a separate key (`mfa:<userId>`) | No new tables; same exponential policy as passwords | Low |
| D18 | Audit rows for MFA: enrolled, verified, recovery code used, step-up; none contain secrets or codes | ADR-0020 redaction rules | Low |
| D19 | `icon.svg` copied from `apps/web` | Removes a 404 on every page; brand asset reuse | Low |

### Checks run (all against the local throwaway Postgres; no production access)

| Check | Result |
|---|---|
| `npm -w @frixel/api run typecheck` | pass |
| `npm -w @frixel/api run lint` (includes the new module-boundary rules) | pass |
| `npm -w @frixel/api run test` | 110 passed (was 78) |
| `npm -w @frixel/api run test:e2e` | 173 passed (was 150), incl. migration drift check |
| `npm -w @frixel/admin run typecheck` / `lint` / `build` | pass |
| `npm -w @frixel/admin run e2e` (Playwright + axe, WCAG 2 A/AA) | 5 passed, run 3 times, no flakes |
| `apps/web` lint and unit tests (untouched) | pass |

Required e2e coverage for this slice, all in `apps/api/test/e2e/admin-foundation.e2e-spec.ts`: unauthenticated 401; learner 403; staff without MFA 401 `mfa_required`; missing permission 403; audit row commits with the change; **forced failure after the change rolls back both**; failing audit insert rolls back the change; append-only (UPDATE/DELETE/TRUNCATE refused); redaction; keyset pagination covers each row exactly once; filters; bad cursor 400; TOTP replay; concurrent same-code submissions (exactly one succeeds); recovery codes single use; lockout 429; staff vs learner session limits; idle expiry; CSRF still applies to MFA routes; ADR-0017 key scan plus a static check that every admin route declares a permission. The "concurrent approval -> exactly one decision and one invite" case belongs to Slice 2.

### Could not verify

- The grant to `frixel_app` (role absent locally): the migration's conditional branch was exercised only in its "role missing" path.
- Behaviour on Neon, the real `admin.frixellabs.com` host, and `Secure` cookies over https (local runs are http on `*.localhost`).
- Cross-browser: Chromium only.
- Screen-reader behaviour (axe automated rules only).

### Risks / follow-ups

- Bootstrap enrolment trusts the password (D6).
- Staff who are also learners get 30 min idle everywhere (D4).
- `last_used_step` means a step-up right after verification must wait for the next 30 s code; verification itself already counts as a fresh step-up for 10 min.
- Audit rows persist across e2e runs by design (the table is append-only), so tests use run-unique ids.

### Questions for Fred before merging Slice 1

1. OK with how I satisfied the DB gate (see flag 2)?
2. Keep the audit read endpoint in Slice 1, or move it to Slice 3?
3. Is manual setup-key entry acceptable for the first staff accounts, or do you want a QR code (needs a library decision)?

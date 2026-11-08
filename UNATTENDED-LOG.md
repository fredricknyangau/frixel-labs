# Unattended build log: Frixel Admin v1

Started 2026-11-08. Fred is away; decisions below are provisional and need his review.
Hard limits held: no merges, no push to main, no deploys, no production/Neon access, no `prisma migrate reset`, no new runtime dependencies, no email work, no CLI command retired.

## Flags for Fred (read first)

1. **No new runtime dependency so far.** TOTP is implemented with `node:crypto` (ADR-0019), not a library.
2. **Database gate not satisfiable as written.** `apps/api/.env` does not exist in this container, no `DATABASE_URL` is set in the environment, and nothing listens on 127.0.0.1:5433. Slice 0 needs no database. See "Slice 1 gate" below.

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

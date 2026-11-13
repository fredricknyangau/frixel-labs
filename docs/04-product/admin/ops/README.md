# Admin parity: run Frixel Labs from the admin, not the CLI

**Status:** Approved for build by Fred, 2026-11-13
**Build prompt:** [`build-prompt.md`](build-prompt.md) · **Run log:** `RUNLOG.md` (the agent creates it)
**Builds on:** ADR-0019, ADR-0020, ADR-0021, ADR-0022, the Academy management slices, PR #20

## Goal

Every operation needed to manage the Academy, or anything else in Frixel Labs, is done from the admin console. The operator CLI (`npm run cli -- …`) stays only for local development and emergencies. It's never the normal way to do a job.

Development and release work isn't covered here: running migrations, building, testing and the agents stay as they are.

## Contract (binding)

### P1: parity inventory

The agent reads every command in `apps/api/src/cli/commands/**`. It then writes a table into RUNLOG:

| CLI command | Admin page and action that does the same job | Gap |
|---|---|---|

Today's commands:

- `publish-content`
- `grant-access`
- `revoke-access`
- `seed-capstone`
- `list-submissions`
- `review-submission`
- `create-invite`
- `list-users`
- `list-access-requests`
- `export-access-requests`
- `record-defense`
- `migrate-status`
- `issue-staff-enrolment` (from PR #20)

Each command ends up in exactly one of three states:

- **covered:** an admin page does the same job with the same rules and audit;
- **built here:** the gap is closed in this PR (see P2);
- **dev-only:** `migrate-status` and `publish-content`, which stays CI-driven per ADR-0022. Anything dev-only is marked so in `apps/api/README.md` and the CLI help text.

### P2: close the gaps

**Issue enrolment code.**

- **Endpoint:** `POST /admin/staff/:id/enrolment-code`. Admin only, with the existing step-up. It reuses the service that `issue-staff-enrolment` calls; it doesn't reimplement it.
- **Response:** the code, once, with its expiry.
- **Audit:** `identity.staff.enrolment_code_issued`. The code itself is never stored in the audit row or written to the logs.
- **Refusals:** 409 when the staff member already has MFA enrolled, and 409 when the target is the caller.
- **UI:** a Team page row action using a level-3 ConfirmDialog (reason and authenticator code). The result dialog shows the code in mono with a Copy button and the expiry, and says the code won't be shown again.

**Record a capstone defence.** Do this only if Submissions or Capstones can't record one today. Mirror the CLI's rules exactly: the same validations, the same audit and the same permission (`academy.capstone:review` or whichever the CLI's service checks).

**Seed capstone definitions.** If `seed-capstone` loads definitions from `content/`, fold it into the existing CI content publish so that publishing content also seeds capstones. Don't build an admin button for it. If it isn't content-driven, it's a gap: build the matching admin action following existing patterns.

**Any other gap** from P1: build it with the existing primitives, permissions (deny by default), audit and masking rules.

**STOP** if closing a gap needs a new table, or a change to an existing column, constraint or index.

### P3: admin defects

These are documented in PR #19's RUNLOG entry:

- **P1:** the `/site` link comes from the registry and shows only when that area has a page.
- **P2 and P4:** the requests table's `aria-label` contains its visible text.
- **P3:** no hard-coded "Audit log" link; navigation comes from the registry only, so instructors never see it.
- **P5:** the `/team`, `/settings` and `/products` tables are keyboard-focusable at 390 px.

The legacy Playwright tests that fail because of these defects must pass afterwards.

## Out of scope

- Migrations, releases, deployment and anything else about how code ships.
- `apps/web`.
- Email (still paused).
- A content editor: authoring stays in Git (ADR-0022).

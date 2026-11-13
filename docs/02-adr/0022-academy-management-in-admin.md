# ADR-0022: Academy management in the admin console

**Status:** Accepted (Fred, 2026-11-12)
**Date:** 2026-11-12
**Amends:** [ADR-0013](0013-academy-content-workflow.md) (publishing moves to CI), [ADR-0017](0017-learner-data-exposure.md) (export wording), [ADR-0019](0019-staff-authentication-and-permissions.md) (new permissions)
**Design:** [`docs/04-product/admin/academy/`](../04-product/admin/academy/README.md)

## Context

The admin console covers access requests, invites, learners, course access and capstone reviews. Content status, learning signals, learner feedback, portfolios, capstone definitions, people and data-rights operations are missing, and publishing content, access-request export and similar operations exist only in the operator CLI, run from a laptop with production credentials.

## Decision

1. **CI publishing (amends ADR-0013).** Authoring stays in Git: lessons are Markdown reviewed by diff. Publishing moves from a laptop to a GitHub Actions job: pull requests touching content get a dry run (no secrets, no database); pushes to `main` touching content run `publish-content` against the production database with a repository secret. Every run is recorded in `academy.publish_runs` (trigger, actor, git sha, summary, trimmed error) and shown on the admin Content page. There is no "Publish now" button and no content editor. The CLI keeps working and records `cli` runs.
2. **New permissions (amends ADR-0019).** `academy.catalogue:read` (admin, instructor), `academy.insights:read` (admin, instructor), `academy.feedback:read|triage`, `academy.portfolios:read|moderate`, `academy.requests:export`, `platform.people:read`, `platform.dsar:write` (admin only). Each slice adds its permissions together with the routes that use them.
3. **Portfolio hide.** An admin may hide a public portfolio for review with a reason. The public route then answers 404, indistinguishable from private. The reason is audited and shown to the owner in their own portfolio data. Unhide needs a reason too.
4. **Export (amends ADR-0017).** The ADR-0017 wording "never exported" becomes: private learner data is **never readable or exported by staff**; **the owner may download it** through a learner endpoint. Staff may export the non-private learner record (profile, enrolments, progress, attempts, capstone work, requests, invites without tokens, portfolio, feedback) for a data-access request. Access-request CSV export is admin-only, masked by default.
5. **Erasure.** An admin may erase a learner's personal data (permission `platform.dsar:write`, step-up, reason, typed email confirmation): private rows and portfolio are deleted, credentials and sessions removed, the user is anonymised, and enrolments, progress, attempts and submissions stay attached to the anonymised id so aggregates remain true. Staff accounts and the caller cannot be erased this way. Irreversible.
6. **Email paused.** No email provider is added. Invites keep "Copy link".
7. **Erasure and decision records (amendment, Fred 2026-11-13).** Decision records are private (ADR-0017) but were protected by an immutability trigger that refused every `DELETE`. One additive migration replaces only `decision_records_immutable` with a dedicated function: `UPDATE` is always refused; `DELETE` is refused unless the transaction ran `SET LOCAL frixel.erasure = 'on'`. Only the erasure service sets it, inside its single transaction. `academy.forbid_modification()` and every other immutable table are unchanged. Tests show that a plain `DELETE` and a plain `UPDATE` are still refused and that the erasure path deletes them. Tradeoff accepted: code able to run `SET LOCAL` can delete decision records.
8. **Erasure also removes pilot feedback and anonymises access requests (Fred 2026-11-13, access-request handling added by the implementer under the same principle).** The learner's pilot feedback text is deleted (the staff export includes it). The learner's access-request rows cannot be deleted (an append-only decision row references them), so their name, email, motivation and IP hash are overwritten with placeholders in the same transaction. The applicable law is the Kenya Data Protection Act, 2019 (No. 24 of 2019).

## Consequences

- Production content changes now follow merge to `main`; a failed or stuck run is visible in the console, and the first CI publish needs the `NEON_DATABASE_URL` repository secret.
- The workflow never migrates the database; migrations stay a separate, deliberate step.
- More surface for staff, each route behind a named permission and audited.

## Alternatives rejected

- **Content editor / CMS in the console:** violates ADR-0013's "no dual content systems".
- **"Publish now" button:** needs a long-running job and production credentials inside the API.
- **Keeping CLI-only publishing:** no history, no review gate, credentials on laptops.

## Reconsider when

Non-engineers author content, or publish runs exceed the CI timeout.

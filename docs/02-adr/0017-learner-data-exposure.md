# ADR-0017: Learner data exposure: private by default, public only by consent

**Status:** Accepted (decided by Fred 2026-11-06)
**Date:** 2026-11-06
**Amended by:** [ADR-0022](0022-academy-management-in-admin.md) (decision records may be deleted by an admin-run erasure, inside its transaction only; "never exported" becomes: never readable or exported by staff; the owner may download it)
**Amended by:** [ADR-0024](0024-learner-profile-and-study-time.md) (the private categories gain the learner profile and study windows)

## Context

Academy v2 ([doc 11](../04-product/academy/11-research-and-positioning.md)) adds personal learner data (journal, study sessions, preferences), a public proof portfolio (G9), a public outcomes page (G10) and a public access-request form. Each could leak data or let someone be identified. We need one rule for what is private, what is public and who can see what.

## Decision

1. **Private by default.** Every learner-owned record (journal entries, study sessions, focus blocks, method trials, review items, twigs, preferences, setup progress, decision records, AI-use disclosures) is readable only by its owner. Another user, including staff, gets `404`. The server enforces this in the service layer on every query (`WHERE user_id = :me`); the UI is never the control.
2. **The journal is private to the learner.** No staff, reviewer or admin API reads it. Operators with direct database access are out of scope for this ADR but are a policy matter (least privilege). The journal is never sent to a model, never exported, and never used in the outcomes aggregates. The learner can edit, soft-delete and hard-delete entries.
3. **Portfolios are opt-in and public only after explicit consent, revocable.** A portfolio is created private. It becomes public only when the learner picks items, chooses a slug and confirms a dialog that states what becomes public. It shows only the items the learner chose. Revoking sets it private immediately; the public route returns `404` for a missing, private or revoked slug (indistinguishable). Rubric results are labelled "reviewed by Frixel Academy (pilot)".
4. **The outcomes page shows aggregates only,** computed from real data, never individual records. **Any figure based on fewer than 10 learners is suppressed** and shown as "not enough data yet". It carries an as-of timestamp and a plain statement of what the numbers do not mean.
5. **The access-request form stores only what `/privacy` lists:** name, email, course, experience level, weekly hours band, device, motivation, consent time, and a salted SHA-256 of the IP address used only for rate limiting. Duplicate submissions (same email + course within 30 days) are idempotent and the response never reveals whether an email already exists.
6. **No third-party analytics, no sale of data, no profiling.**

## Alternatives considered

- Staff-readable journal for mentoring: rejected; trust and honesty in reflection matter more, and mentor access can be a future opt-in per entry.
- Public-by-default portfolios: rejected; consent must be explicit and revocable.
- Publishing small-number outcome figures: rejected; with a pilot cohort, small figures identify individuals and mislead.

## Consequences

- Positive: a short, testable rule set; privacy tests per endpoint (other user and staff => 404).
- Negative: no staff support view of journals; revoked portfolios may remain in third-party caches or search indexes for a time (the consent dialog says so); outcomes will show "not enough data yet" until the pilot has 10+ learners per figure.
- Reconsider if: mentors are introduced (opt-in sharing), or legal review changes the retention rules.

# ADR-0024: Learner profile and study-time choice

**Status:** Accepted (Fred, 2026-11-13)
**Date:** 2026-11-13
**Amends:** [ADR-0017](0017-learner-data-exposure.md)
**Relates to:** [ADR-0012](0012-data-access-prisma.md), [ADR-0022](0022-academy-management-in-admin.md)
**Brief and contract:** [`docs/04-product/academy/learner-e/`](../04-product/academy/learner-e/README.md)

## Context

Learners cannot say who they are, cannot choose how long to study or when, and cannot finish a focus block early. Study lengths were three fixed values, the weekly target was mandatory, and every "this week" figure used UTC, so a learner in Nairobi saw their Monday start at 03:00. Slice E adds a profile, free study lengths and preferred study times.

## Decision

1. **Profile and study windows are learner-private.** This amends ADR-0017: the list of private categories gains *learner profile* (bio, learning goal, situation, location, links, time zone) and *study windows*. Staff routes never read or export them. The learner's self-export includes them. Erasure deletes them in the same transaction as the other private rows.
2. **Durations are bounded ranges, not lists.** Focus 5-120 minutes, break 1-30, planned session 5-240. The earlier values (12/25/50, 3/5/10, 25/50/75) stay as one-tap presets. The weekly target is optional: 1-28 sessions, or none. The three `learner_preferences` CHECK constraints and the `NOT NULL` on the target are widened in one forward migration. Every existing row already satisfies the new rules.
3. **Finishing early.** A learner can finish a running or paused focus block early. The counted minutes are the real ones (a paused block counts up to the moment it was paused). Under one minute counts as cancelled. `completeBlock` and `cancel` are unchanged.
4. **Weeks use the learner's time zone.** Week start, minutes by weekday and sessions this week are computed in the zone stored on the profile (default `Africa/Nairobi`; an invalid stored zone falls back to it). The computation uses `Intl.DateTimeFormat` only, so there is no new dependency. Staff aggregates (insights, outcomes, pilot metrics) stay in UTC.
5. **Windows are a plan, not a gate.** No route refuses to start a session or block because of the time. Windows are wall-clock times in the profile's zone, at most 21, at least 15 minutes each, not crossing midnight, not overlapping on a weekday. Overlap and the 21 limit are checked in the service; an exclusion constraint would need `btree_gist`, a new extension.
6. **Account actions for the owner.** Display name change, password change, and listing and revoking own sessions are added under `/auth`. They add routes only: session lifetime, cookie attributes, rotation, CSRF and step-up are unchanged. Changing a password revokes the user's other sessions, counts a wrong current password toward the existing per-account lockout, and is refused for accounts with MFA or a staff role (those flows stay in Frixel Admin).

## Alternatives considered

- Keeping fixed duration lists: rejected; learners asked for 37-minute blocks and the lists encoded a guess, not a need.
- A reminder system driven by windows: rejected for now; email is paused ([ADR-0023](0023-outbound-messages.md)) and windows are a plan, not a gate.
- Staff-visible profile for mentoring: rejected for the same reason as the journal in ADR-0017.
- Storing the zone as a UTC offset: rejected; offsets change with daylight saving.
- Storing device or IP on sessions to show "which device": rejected; it is not stored today and this slice does not start storing it.

## Consequences

- Positive: one testable rule set; the private data stays out of every staff route (the ADR-0017 tripwire gains the new keys).
- Negative: the previous weekly "x of y" figure has no denominator when the target is none; every reader must handle `null`. Week figures shift for learners outside UTC the first time they are read after deploy.
- Reconsider if: mentors are introduced (opt-in sharing of profile data), or reminders are built (windows would then need a notification consent model).

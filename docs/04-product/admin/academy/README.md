# Academy management in Frixel Admin: build brief

**Status:** Approved for build by Fred, 2026-11-12
**Audit and proposal:** Claude Doc "Frixel Admin: Academy management audit and proposal" (https://claude.ai/artifact/BULqPDk4AhWoUtv85kCJsY, private to Fred)
**API contract:** [`api-contract.md`](api-contract.md) · **Build prompt:** [`build-prompt.md`](build-prompt.md) · **Run log:** [`RUNLOG.md`](RUNLOG.md)
**Builds on:** Admin v2 ([`../v2/README.md`](../v2/README.md)), ADR-0013, ADR-0017, ADR-0018, ADR-0019, ADR-0020, ADR-0021

## Goal

Run the whole Academy from the admin console. Today the admin covers access requests, invites, learners, course access and capstone reviews. Content status, learning signals, learner feedback, portfolios, capstone definitions, people and data rights are missing, and four operations exist only in the CLI.

## Decisions (Fred, 2026-11-12)

| Decision | Choice |
|---|---|
| Content publishing | A GitHub Actions job runs `publish-content` on pushes to `main` that touch content; pull requests get a dry run. Authoring stays in Git (ADR-0013, amended). |
| Public portfolios | An admin can "Hide for review" with a reason; audited; the learner sees the reason in their portfolio data. |
| Data-access export | Staff export the learner record only. The learner downloads their own private data through a new learner endpoint. ADR-0017 wording amended. |
| Learning page | Admin and instructor. |
| Email (Resend) | Paused. Invites keep Copy link. No email provider in this build. |
| How it is built | One Claude Code session in auto mode, slices in order, one PR per slice. Fred reviews and merges. |

## Slices

| Slice | Branch | Delivers |
|---|---|---|
| A | `feat/academy-admin-a` | ADR-0022, CI content publishing, publish-run history, Courses, Course detail with enrolments, Content page |
| B | `feat/academy-admin-b` | Learning page (per-lesson drop-off, quiz pass rates, hardest questions), learner detail with per-lesson progress and attempts |
| C | `feat/academy-admin-c` | Feedback inbox with triage, Portfolios with hide/unhide, Capstones, Outcomes preview |
| D | `feat/academy-admin-d` | People (all users), data-access export, erasure, learner self-export endpoint, access-request CSV export |

Academy sidebar when done: Overview · Access requests · Invites · Learners · Courses · Learning · Submissions · Capstones · Feedback · Portfolios · Content. Platform gains People.

## Out of scope

A content editor or CMS, a "Publish now" button, any email sending, cohorts, a learner-app button for the self-export (the endpoint ships; the button is a later web task), changes to `apps/web`.

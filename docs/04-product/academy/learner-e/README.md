# Academy slice E: learner profile, study-time choice, portfolio sharing, UI consistency

**Status:** Approved for build by Fred, 2026-11-13
**API contract:** [`api-contract.md`](api-contract.md) · **Build prompt:** [`build-prompt.md`](build-prompt.md) · **Run log:** `RUNLOG.md` (the agent creates it)
**Builds on:** Academy management slices A–D ([`../../admin/academy/README.md`](../../admin/academy/README.md)), ADR-0012, ADR-0016, ADR-0017, ADR-0022
**Runs after:** PR D, `fix/admin-e2e-legacy` and `fix/admin-decisions` are merged into `main`.

## Goal

Slices A–D gave staff control of the Academy. Slice E is for learners. It adds five things:

- a profile page that says who the learner is;
- free choice of study lengths and study times;
- an easy way to share the portfolio;
- a "Download my data" button;
- a learner app that looks and behaves the same on every page and every screen size.

## Decisions (Fred, 2026-11-13)

| Decision | Choice |
|---|---|
| Block lengths | Any whole minute within sane bounds: focus 5–120, break 1–30, planned session 5–240. The old values (12/25/50, 3/5/10, 25/50/75) stay as one-tap presets. |
| Finishing early | "I'm done" ends a running or paused focus block now, and the real minutes count. A block under 1 minute is recorded as cancelled. |
| Study times | The learner picks preferred days and time windows (for example Mon and Wed 19:00–21:00) in their own time zone. They are a plan, not a gate: studying outside them is never blocked. No reminders, because email is paused. |
| Weekly target | Optional. 1–28 sessions, or "No target". |
| Profile contents | Name and account (display name, email read-only, change password, signed-in sessions). Study preferences. Portfolio and data. Learning summary. Also "who they are": short bio, learning goal, current situation, location, links. |
| Privacy | The profile, study windows and time zone are learner-private (ADR-0017 categories, ADR-0024). Staff never read or export them; the learner's self-export includes them; erasure deletes them. |
| Portfolio | Always in the learner nav. The page shows "Nothing to share yet: start your capstone" until the learner has something to share. Copy link, Preview, and the "Hidden by Frixel for review: <reason>" notice. |
| Feedback status | Learners see their own feedback with a status (Received, Planned, Done, Not planned). The staff note is never shown. |
| Fred's observations (2026-11-13) | 1) onboarding questions must be relevant; 2) learners create their own sessions and times; 3) "Check yourself" styling is wrong; 4) the notebook must fit phones; 5) the user journey must be broken down; 6) related features grouped; 7) a learner completes a step before the next; 8) bottom-nav taps are slow on phones. Parts E4 and E6–E8 cover them. |
| Order of steps | Session steps (Plan → Focus → Check → Reflect) run in order. Lessons in a path unlock in order: the next opens when the current is complete (its quiz passed, if it has one). Enforced by the API, not only the UI. Skipping by placement comes later with the flagship path. |

## Parts (one session, two PRs: `feat/academy-learner-e` for E1–E5, `feat/academy-learner-journey` for E6–E8, based on the first)

| Part | Delivers |
|---|---|
| E1 | ADR-0024; migration (profile table, study-window table, relaxed preference constraints); API for profile, windows, preferences, finish-early, account (display name, password, sessions), learner feedback list; export and erasure cover the new tables |
| E2 | `/learn/profile` page with five sections; avatar menu entry; free-length timer controls with presets and "I'm done"; study windows editor; dashboard "next study window" line; week figures in the learner's time zone |
| E3 | Portfolio in the nav; copy link, Preview, hidden notice, empty state; "Download my data" |
| E4 | UI consistency and responsiveness audit of every learner page at 360, 390, 768, 1024 and 1440, then the fixes |
| E5 | "Your feedback" list with statuses |
| E6 | Onboarding cut to the questions that change something, each saying why it is asked |
| E7 | A guided session flow: steps in order, a proper "Check yourself" step, learners start their own session; lessons unlock in path order |
| E8 | The learner journey regrouped: four nav groups, related features together; fast, responsive navigation on phones |

## Out of scope

- Avatar or photo upload (needs storage; initials stay).
- Reminders or notifications.
- Calendar sync.
- A public profile.
- Changing the email address (identity-level change, needs email verification, and email is paused).
- Staff-side views of any new data.
- Changes to the `(site)` layout or the shared meaning of tokens in `globals.css`.

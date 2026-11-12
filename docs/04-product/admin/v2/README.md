# Frixel Admin v2: Build Brief

**Status:** Approved for build by Fred, 2026-11-11
**Owner:** Fred
**Decisions:** [ADR-0018](../../../02-adr/0018-admin-ui-placement.md), [ADR-0019](../../../02-adr/0019-staff-authentication-and-permissions.md), [ADR-0020](../../../02-adr/0020-platform-audit-log.md) (all accepted 2026-11-11), [ADR-0021](../../../02-adr/0021-admin-area-registry.md) (new)
**Design:** [`prototype/`](prototype/README.md) (live canvas: https://claude.ai/artifact/GRac8DdWqJfjZcUG97dTSt, private to Fred)
**API contract:** [`api-contract.md`](api-contract.md)
**Build prompts:** [`build-prompt.md`](build-prompt.md) (backend: Claude Code, frontend: Antigravity)
**Coordination log:** [`HANDOFF.md`](HANDOFF.md)

## 1. Why v2

v1 (PRs #5 to #9) works and is well tested, but it is shaped around the Academy: a fixed sidebar, no Home, no idea of other products. v2 keeps every v1 backend capability and changes three things:

1. **One shell, one area per product.** A product switcher, a sidebar for the current area, breadcrumbs and a command palette (⌘K), all built from the API's registry (ADR-0021).
2. **Home is a work queue.** "Needs attention" across products first, then four Academy pilot figures, product status, recent activity.
3. **Seven shared building blocks.** Every screen is built from DataTable, DetailPage, EntityDrawer, ConfirmDialog, EmptyState, StatTile and StatusPill, so the build cannot drift from the design again.

## 2. Information architecture

| Area | Stage | Pages | Notes |
|---|---|---|---|
| Frixel Labs (platform) | n/a | Home, Products, Team & access, Audit log, Settings | Settings = your MFA and your sessions |
| Academy | pilot | Overview, Access requests, Invites, Learners (+ detail), Submissions | All v1 capabilities, regrouped |
| Website (`site`) | live | Leads (not collecting) | Honest empty state with the 3 steps that turn it on. **No backend work.** |
| Brand | live | Assets & tokens | Read-only. Any staff member |
| Frixel Connect | pre_launch | Overview (setup checklist) | Tenants, Payments, Routers shown as "after first tenant" |
| KukuFiti | pre_launch | Overview (setup checklist) | Farms, Flocks shown as "after first farm" |

URL scheme in `apps/admin`: `/` Home · `/products` · `/team` · `/audit` · `/settings` · `/academy` · `/academy/requests` · `/academy/invites` · `/academy/learners` · `/academy/learners/[id]` · `/academy/submissions` · `/site/leads` · `/brand` · `/connect` · `/kukufiti`. Old v1 paths redirect permanently (`/access-requests` → `/academy/requests`, `/invites` → `/academy/invites`, `/learners` → `/academy/learners`, `/submissions` → `/academy/submissions`, `/sessions` → `/settings`).

## 3. Behaviour to keep from the design

- Access requests: tabs Pending / Decided / All; review in a right-hand drawer; select several and approve together; reject always needs a reason.
- Destructive-action ladder: (1) reversible: act, then an Undo toast; (2) serious: a dialog that names the object and requires a reason; (3) high blast radius (suspend, role change, MFA reset): reason plus a fresh authenticator code (step-up, ADR-0019).
- Every mutation's toast shows its audit request id.
- Emails masked everywhere (`a•••••@example.com`); "Reveal" is a logged action for admins only.
- Learner detail shows identity, enrolment, progress, submissions and activity. A visible panel says journals, sessions and notes are private (ADR-0017).
- Pre-launch areas: setup checklist, one primary button, a dashed "unlocks after setup" card. Never a grid of zeros.
- Mobile (below 768px): bottom bar (Home, Queue, Search, Products), approve-only triage. Anything needing a reason stays on desktop.

## 4. What changes from the design on purpose

- The design's "Sessions completed" tile becomes **"Lessons completed"**. Counting study sessions, even in aggregate, reads study-session data that ADR-0017 keeps private. Lesson progress is enrolment data and is allowed.
- Product ids follow the existing registry: `site`, not `website`.

## 5. Out of scope for v2

Website leads storage, email delivery (Resend), impersonation, saved views, customisable Home, notification centre, two-person approvals, anything inside Connect or KukuFiti beyond the checklist, a shared `packages/ui`, new UI libraries.

## 6. Production prerequisites (unchanged from v1, still open)

Two database roles (`frixel_migrate`, `frixel_app`) before the audit table is truly append-only; `MFA_ENCRYPTION_KEY`; the admin origin in `ALLOWED_ORIGINS`; `INVITE_BASE_URL`; enrol each staff authenticator right after rollout.

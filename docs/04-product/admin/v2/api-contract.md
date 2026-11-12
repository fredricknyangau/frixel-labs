# Admin v2 API contract

**Owner:** backend (Claude Code). **Consumer:** `apps/admin` (Antigravity).
**Status:** frozen for v2 on 2026-11-11. A change to anything here is a contract change: the backend agent writes it in [`HANDOFF.md`](HANDOFF.md) **before** changing code, and the frontend agent adapts. Neither agent edits this file without recording the change in HANDOFF.

All paths are under `/api/v1`, same origin (ADR-0015), session cookie + CSRF header as in v1. Errors use the existing envelope from `core/errors` (`{ error: { code, message, request_id } }`). Times are ISO 8601 UTC; the UI shows EAT. Every response that changes state carries the audit `request_id` the toast shows (v1 already returns it in the `x-request-id` header; keep that).

Conventions:
- `email_masked`: first character + `•••••` + `@domain` (e.g. `a•••••@example.com`). Computed server-side. **No admin endpoint returns a full email except the two reveal endpoints.**
- Collections use the v1 keyset envelope `{ items, next_cursor }`.
- Every endpoint below is guarded by `SessionGuard` + `PermissionsGuard` (MFA-verified staff session), deny by default.

---

## New in v2

### 1. `GET /admin/registry` (any staff)

```ts
type Stage = 'platform' | 'live' | 'pilot' | 'pre_launch';
interface RegistryResponse {
  areas: Array<{
    id: 'platform' | 'academy' | 'site' | 'brand' | 'connect' | 'kukufiti';
    name: string;            // "Frixel Labs", "Academy", "Website", "Brand", "Frixel Connect", "KukuFiti"
    mono: string;            // one character for the switcher square: F A W B C K
    stage: Stage;
    summary: string;
    base_path: string;       // "/", "/academy", "/site", "/brand", "/connect", "/kukufiti"
    nav: Array<{
      key: string;           // "requests"
      label: string;         // "Access requests"
      href: string;          // "/academy/requests"
      available: boolean;    // false = shown greyed with `unavailable_reason`
      unavailable_reason: string | null; // "after first tenant", "not collecting yet"
      badge: 'pending_requests' | 'submissions_awaiting' | null; // count comes from /admin/home
    }>;
  }>;
}
```
Items the caller lacks the permission for are omitted (not greyed). An area with no visible items is omitted. `platform` is always first. The internal `admin` product entry is not an area.

### 2. `GET /admin/home` (any staff; each block present only if permitted)

```ts
interface HomeResponse {
  generated_at: string;
  attention: Array<{
    key: 'pending_requests' | 'submissions_awaiting' | 'defenses_to_record' | 'invites_expiring_24h';
    area: 'academy';
    count: number;           // only items with count > 0 are returned
    label: string;           // "Access requests waiting for a decision"
    detail: string | null;   // "Oldest waiting 2 days"
    href: string;            // "/academy/requests"
  }>;
  badges: { pending_requests: number | null; submissions_awaiting: number | null };
  academy_pilot: null | {    // requires academy.learners:read
    window_days: 7;
    tiles: Array<{
      key: 'active_learners' | 'lessons_completed' | 'median_hours_to_decision' | 'invites_accepted';
      label: string;
      value: number;         // invites_accepted: accepted count
      of: number | null;     // invites_accepted: invites created in the window; otherwise null
      prior: number | null;  // same metric for the previous 7 days
      series: number[];      // 7 daily values, oldest first
      unit: 'count' | 'hours';
    }>;
  };
  recent_activity: null | Array<AuditItem>; // requires platform.audit:read; latest 5
}
```
Sources (ADR-0017): `active_learners` = distinct learners with a lesson progress event in the window; `lessons_completed` = lesson completions; never study sessions, focus blocks, journal or notes. `median_hours_to_decision` = request created → decision. Aggregates of fewer than 10 learners are **not** suppressed here (staff-only, not published), but must never be exposed outside the admin API.

### 3. `GET /admin/academy/funnel` (`academy.learners:read`)

```ts
interface FunnelResponse { since: string; steps: Array<{ key: 'requested'|'approved'|'accepted_invite'|'finished_lesson_1'|'active_7d'; label: string; count: number }> }
```

### 4. `POST /admin/access-requests/decisions` (`academy.requests:decide`)

Batch decide. Body: `{ ids: uuid[] (1..50, unique), decision: 'approve' | 'reject', reason?: string (1..500, required for reject) }`.
Each id is decided in **its own transaction** with the v1 locking rule (`SELECT … FOR UPDATE`, one decision per request). Partial success is normal and reported per id:
```ts
interface BatchDecisionResponse {
  results: Array<{
    id: string;
    outcome: 'approved' | 'rejected' | 'already_decided' | 'not_found' | 'failed';
    invite: null | { id: string; email_masked: string; expires_at: string; link: string }; // link shown once
    request_id: string;      // audit request id for this item
    error: null | { code: string; message: string }; // set only for 'failed' (e.g. an open invite already exists); other items in the batch still run
  }>;
}
```
HTTP 200 even when some items are `already_decided` or `failed` (contract-change 2026-11-12: `failed` added, see HANDOFF). `reason` may be omitted on approve (the audit row then records "Approved in batch"). 400 on validation. The single-item `POST /admin/access-requests/:id/decision` stays.

### 5. `POST /admin/learners/:id/reveal` and `POST /admin/access-requests/:id/reveal` (`academy.pii:reveal`, admin only)

Body: `{}` (no reason required; the act itself is the record). Response: `{ email: string, request_id: string }`. Writes audit action `academy.learner.email_revealed` / `academy.request.email_revealed`; the audit insert is the only write, and the email is returned only after it commits. Rate-limited (reuse `@nestjs/throttler`, 30 per 10 minutes per staff user).

### 6. `GET /admin/search?q=` (any staff; groups filtered by permission)

`q`: 2..64 chars, trimmed. Matches name or email prefix, case-insensitive. Max 5 items per group.
```ts
interface SearchResponse {
  groups: Array<{
    kind: 'access_request' | 'learner';   // access_request needs academy.requests:read; learner needs academy.learners:read
    items: Array<{ id: string; label: string; sublabel: string /* email_masked or status */; href: string /* learner: /academy/learners/<id>; access_request: /academy/requests?review=<id> */ }>;
  }>;
}
```
Navigation and action commands in ⌘K come from the registry, not from this endpoint. Searches are not audited. Throttled (60 per minute per user).

---

## Changed in v2

| Endpoint | Change |
|---|---|
| `GET /admin/access-requests`, `GET /admin/invites`, `GET /admin/learners`, `GET /admin/learners/:id`, `GET /admin/staff` | `email` → `email_masked`. Staff list may keep the full email for the caller's own row only. |
| `GET /admin/access-requests` | add `status=all` and `decided`; add `search` (name/email prefix). Each item adds `decided_by_display_name`, `decided_at`, `reason` when decided. |
| `GET /admin/audit` | add `area` filter (`academy` \| `platform`; derived from the action prefix: `academy.*` → academy, `identity.*` / `platform.*` → platform). Each item adds `area`, `actor_display_name` and `target_label` (masked where it is an email). |
| `GET /admin/products` | entries gain `stage: 'pre_launch'` for Frixel Connect and KukuFiti (health `not_configured`), and `brand`. Stage `internal` stays for the admin console row. |
| `GET /admin/me` | unchanged shape; `permissions` now may include `academy.pii:reveal`. |
| `GET /admin/overview` | **removed** in the backend's last slice (the frontend no longer calls it). Use `GET /admin/home`. |
| `POST /admin/access-requests/:id/decision`, `POST /admin/invites`, `POST /admin/invites/:id/reissue` | the returned `invite` carries `email_masked` instead of `email` (contract-change 2026-11-12). |

Unchanged and reused by the v2 UI: single decision, invites create/revoke/reissue, learner access grant/revoke, submissions list/review/defense, staff roles/status/MFA reset (step-up), own sessions, `POST /admin/users/:id/status` (also used to suspend a learner; already needs `identity.staff:write` + step-up).

## Permission map after v2 (ADR-0019 as amended by ADR-0021)

`academy.pii:reveal` is added to `PERMISSIONS`; `admin` holds it, `instructor` does not. Nothing else changes.

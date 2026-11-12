# Academy management: API contract

Owner: the backend part of each slice. Consumer: `apps/admin`. Conventions are those of [`../v2/api-contract.md`](../v2/api-contract.md): `/api/v1`, session cookie + CSRF header, the `core/errors` envelope, ISO 8601 UTC times, keyset collections `{ items, next_cursor }`, `email_masked` everywhere, `SessionGuard` + `PermissionsGuard`, deny by default, every mutation audited in the same transaction.

If the backend must deviate, it updates this file in the same commit and writes a RUNLOG entry saying what changed and why. Field names below are binding; small additions are allowed.

## New permissions (ADR-0022 amends the ADR-0019 table)

| Permission | admin | instructor | Slice |
|---|---|---|---|
| `academy.catalogue:read` | yes | yes | A |
| `academy.insights:read` | yes | yes | B |
| `academy.feedback:read` | yes | no | C |
| `academy.feedback:triage` | yes | no | C |
| `academy.portfolios:read` | yes | no | C |
| `academy.portfolios:moderate` | yes | no | C |
| `academy.requests:export` | yes | no | D |
| `platform.people:read` | yes | no | D |
| `platform.dsar:write` | yes | no | D |

Each slice adds its registry nav items (`products.config.ts`) with the matching permission, so the shell shows them only to staff who hold it.

---

## Slice A: catalogue, enrolments, content publishing

### Data

`academy.publish_runs` (additive migration):
`id uuid v7 pk`, `started_at timestamptz`, `finished_at timestamptz null`, `status text CHECK (status IN ('running','succeeded','failed','dry_run'))`, `trigger text CHECK (trigger IN ('ci','cli'))`, `actor text` (e.g. `ci:github-actions run 123456`, `cli:fred`), `git_sha text null`, `summary jsonb` (`{courses_created, courses_unchanged, lessons_created, lessons_unchanged, paths, guides}`), `error text null CHECK (char_length(error) <= 2000)`. Index on `(started_at DESC, id DESC)`.

`publish-content` writes a `running` row before publishing and finishes it as `succeeded` or `failed` (error message trimmed, no stack traces, no secrets). `--dry-run` writes a `dry_run` row only when it can reach the database; it never fails because the database is absent. Trigger = `ci` when `GITHUB_ACTIONS=true`, else `cli`. A system audit row `academy.content.published` (actor null) is written with the succeeded run.

### `GET /admin/academy/courses` (`academy.catalogue:read`)
```ts
{ paths: Array<{ slug; title; status; review_status; courses: Array<{ slug; position; optional: boolean }> }>;
  courses: Array<{ slug; title; summary; status; status_label: string|null; review_status; self_enrol: boolean;
    owner_name; reviewer_name: string|null;
    live_version: null | { version: number; published_at; git_sha: string|null };
    module_count; lesson_count; active_enrolments }> }
```

### `GET /admin/academy/courses/:slug` (`academy.catalogue:read`)
```ts
{ course: /* same shape as an item above */;
  modules: Array<{ slug; title; position;
    lessons: Array<{ slug; title; position; estimated_minutes;
      live_version: null | { version; published_at; git_sha: string|null; review_status };
      assessment: null | { pass_mark_percent; question_count; attempts_allowed: number|null } }> }>;
  versions: Array<{ version; published_at; git_sha: string|null; content_hash }> }  // newest first
```
404 for an unknown slug.

### `GET /admin/academy/courses/:slug/enrolments` (`academy.learners:read`)
Keyset, newest first. Query: `status=active|revoked|all` (default `active`).
```ts
{ items: Array<{ user_id; display_name; email_masked; source; granted_by; created_at; revoked_at: string|null }>; next_cursor }
```
Grant and revoke reuse `POST /admin/learners/:id/access`.

### `GET /admin/academy/publish-runs` (`academy.catalogue:read`)
Keyset, newest first: `{ items: Array<{ id; started_at; finished_at; status; trigger; actor; git_sha; summary; error }>; next_cursor }`

### `GET /admin/academy/content-status` (`academy.catalogue:read`)
```ts
{ live: null | { git_sha; finished_at; run_id };      // last succeeded run
  latest_run: null | { id; status; started_at; git_sha; error };
  stale_running: boolean }                             // a run 'running' for over 15 minutes
```

### CI: `.github/workflows/academy-content.yml`
- `pull_request` touching `content/academy/**` or `apps/api/src/modules/academy/content/**`: build the API, run `publish-content --dry-run`. No secrets.
- `push` to `main` with the same paths, plus `workflow_dispatch`: build, then `publish-content` with `DATABASE_URL` from the `NEON_DATABASE_URL` repository secret.
- `permissions: contents: read`; `concurrency: academy-content` (no cancel-in-progress on main); Node version from `.nvmrc`; `npm ci`; the database is never migrated by this job.

---

## Slice B: learning signals

### `GET /admin/academy/insights/lessons?course=<slug>&from=<date>&to=<date>` (`academy.insights:read`)
Window defaults to the last 30 days, Africa/Nairobi days. Sources: `lesson_progress`, `progress_events`, `assessment_attempts` only (ADR-0017).
```ts
{ course: { slug; title }; window: { from; to };
  lessons: Array<{ lesson_slug; title; module_title; position;
    learners_started; learners_completed; completion_rate: number|null;   // 0..1, null when started = 0
    median_minutes_to_complete: number|null;                               // first_viewed_at -> first_completed_at
    attempts; learners_attempted; pass_rate: number|null }> }              // pass_rate = learners who passed / learners_attempted
```

### `GET /admin/academy/insights/questions?course=<slug>&limit=10` (`academy.insights:read`)
Most-missed questions on the live lesson versions. Derive correctness from `assessment_attempts.results` (inspect its stored shape; do not change it).
```ts
{ items: Array<{ lesson_slug; lesson_title; question_position; prompt_excerpt; answered; wrong_rate }> }
// prompt_excerpt: HTML stripped, max 140 chars. limit 1..25.
```

### `GET /admin/learners/:id` (extended, `academy.learners:read`)
Adds, never removing existing fields:
```ts
progress: Array<{ course_slug; lesson_slug; lesson_title; module_title; status; first_viewed_at; first_completed_at }>;
attempts: Array<{ course_slug; lesson_slug; attempt_number; percent; passed; created_at }>   // newest first; never answers
```

---

## Slice C: feedback, portfolios, capstones, outcomes

### Data (additive)
- `academy.pilot_feedback` gains `status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','planned','done','wont_do'))`, `staff_note text NOT NULL DEFAULT '' CHECK (char_length(staff_note) <= 1000)`, `triaged_by uuid null`, `triaged_at timestamptz null`.
- `academy.portfolios` gains `hidden_at timestamptz null`, `hidden_reason text null CHECK (hidden_reason IS NULL OR char_length(btrim(hidden_reason)) BETWEEN 1 AND 500)`, `hidden_by uuid null`. The public route returns 404 when `hidden_at IS NOT NULL` (indistinguishable from private). `GET /api/v1/academy/me/portfolio` adds `hidden: null | { reason; at }` so the learner can see why.

### `GET /admin/academy/feedback?status=new|planned|done|wont_do|all` (`academy.feedback:read`)
Keyset, newest first: `{ items: Array<{ id; created_at; page; text; status; staff_note; triaged_at; learner: { user_id; display_name; email_masked } }>; next_cursor }`

### `POST /admin/academy/feedback/:id/triage` (`academy.feedback:triage`)
Body `{ status, note?: string (0..1000) }`. Audit `academy.feedback.triaged` (before/after status, note length only). Returns the item.

### `GET /admin/academy/portfolios?state=public|hidden|all` (`academy.portfolios:read`)
Public or hidden portfolios only; private ones are never listed. Keyset: `{ items: Array<{ id; slug; headline; item_count; consented_at; hidden_at; hidden_reason; public_url; learner: { user_id; display_name; email_masked } }>; next_cursor }`

### `POST /admin/academy/portfolios/:id/hide` and `/unhide` (`academy.portfolios:moderate`)
Body `{ reason: string (1..500) }`, required for both. Hide requires the portfolio to be public; unhide requires it hidden; otherwise 409. Audit `academy.portfolio.hidden` / `academy.portfolio.unhidden`.

### `GET /admin/academy/capstones` (`academy.catalogue:read`)
`{ items: Array<{ slug; title; level; path_slug; projects: number; by_stage: Array<{ stage; stage_key; in_progress; submitted; accepted }> }> }`

### `GET /admin/academy/capstones/:slug/projects` (`academy.submissions:read`)
Keyset: `{ items: Array<{ project_id; title; learner: { user_id; display_name; email_masked }; current_stage; current_stage_key; status; last_submission_at: string|null }>; next_cursor }`

### `GET /admin/academy/outcomes-preview` (`academy.insights:read`)
Exactly what the public outcomes endpoint returns, plus `suppressed: number` (figures hidden by the 10-learner rule) and `as_of`.

---

## Slice D: people, data rights, export

### `GET /admin/people?search=&role=learner|instructor|admin&status=active|disabled` (`platform.people:read`)
Keyset by `created_at DESC, id DESC`: `{ items: Array<{ id; display_name; email_masked; roles; status; created_at; areas: Array<'academy'> }>; next_cursor }`. `search` = name or email prefix (reuse the prefix-search helper and indexes).

### `GET /admin/people/:id` (`platform.people:read`)
`{ id; display_name; email_masked; roles; status; created_at; academy: null | { enrolments: number; access_requests: number; invites: number; has_portfolio: boolean } }`

### `POST /admin/people/:id/export` (`platform.dsar:write`)
Returns `application/json` as an attachment (`frixel-export-<id>-<date>.json`): profile, roles, enrolments, lesson progress, assessment attempts (with the learner's own answers), capstone projects, milestones, submissions, reviews, defenses, access requests, invites (no tokens), portfolio and items, pilot feedback. **Excludes every ADR-0017 private category.** Audit `platform.dsar.exported` with row counts per section only. Throttled.

### `POST /admin/people/:id/erase` (`platform.dsar:write`, step-up)
Body `{ reason (1..500), confirm_email: string }` where `confirm_email` must equal the person's real email (the UI asks the admin to type it; the API compares case-insensitively without returning it). One transaction:
- delete every ADR-0017 private row for the user, plus notes, review items, twigs, portfolio items and the portfolio;
- revoke sessions; delete password credential, MFA factor and recovery codes;
- anonymise the user: `email = 'erased+<id>@invalid'`, `display_name = 'Erased learner'`, `status = 'disabled'`;
- keep enrolments, progress, attempts and submissions attached to the anonymised id so aggregates stay true;
- audit `platform.dsar.erased` (no personal data in before/after).

Refused with 409 for staff accounts and for the caller. Irreversible: the UI uses ConfirmDialog level 3.

### `GET /api/v1/academy/me/export` (any signed-in learner)
The learner's own data, **including** their private categories (journal, sessions, notes, preferences, reflections and the rest). Returned only to the owner. ADR-0017 is reworded: private data is never readable by staff and never exported by staff; the owner may download it. Throttled; audited as `academy.learner.self_exported` (counts only).

### `GET /admin/access-requests/export?status=&search=&include_emails=false` (`academy.requests:export`)
`text/csv`, UTF-8, header row, the same filters as the list. Emails masked unless `include_emails=true`. Audit `academy.requests.exported` with row count, filters and `include_emails`. Max 5,000 rows.

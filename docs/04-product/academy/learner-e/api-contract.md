# Slice E contract (binding)

Conventions are the ones already in place for the learner API:

- routes under `/api/v1`, behind `SessionGuard`, with the user id taken from the session and never from the request;
- class-validator DTOs and `AppError`;
- responses in the casing the existing learner endpoints use;
- the same CSRF protection that existing learner mutations use.

A needed change goes into this file in the same commit, with a RUNLOG entry.

## 1. ADR-0023: Learner profile and study-time choice

`docs/02-adr/0023-learner-profile-and-study-time.md`, status *Accepted (Fred, 2026-11-13)*. It records the following:

- **Profile.** The learner profile and study windows are learner-private data. This amends ADR-0017: the list of private categories gains *learner profile* (bio, learning goal, situation, location, links, time zone) and *study windows*. Staff routes never read or export them. The learner's self-export includes them. Erasure deletes them.
- **Durations.** Fixed duration lists are replaced by bounded ranges: focus 5–120, break 1–30, planned session 5–240. The weekly target is optional (1–28 or none).
- **Finishing early.** The learner can finish a focus block early. The counted minutes are the real ones. Under one minute counts as cancelled.
- **Weeks.** Week figures (week start, minutes by weekday, sessions this week) use the learner's time zone. Before this, they used UTC.
- **Windows are a plan, not a gate.** No route refuses to start a session or block because of the time.
- **Amendment lines.** Add an "Amended by ADR-0023" line to ADR-0017, and update the ADR README index.

## 2. Migration (one, created with `--create-only`, reviewed SQL, forward-only)

### `academy.learner_profiles`

| column | type | rule |
|---|---|---|
| `user_id` | uuid PK | FK to the users table, `ON DELETE CASCADE`, same pattern as `learner_preferences` |
| `bio` | text NOT NULL DEFAULT '' | `char_length(bio) <= 280` |
| `learning_goal` | text NOT NULL DEFAULT '' | `<= 280` |
| `situation` | text NULL | `IN ('student','employed_in_tech','employed_other','self_employed','looking_for_work','other')` |
| `location` | text NOT NULL DEFAULT '' | `<= 80`, free text (for example "Nakuru, Kenya") |
| `github_url`, `linkedin_url`, `website_url` | text NULL | `<= 200` and `~ '^https://'` |
| `time_zone` | text NOT NULL DEFAULT 'Africa/Nairobi' | `<= 64`. The API validates it against `Intl.supportedValuesOf('timeZone')` |
| `created_at`, `updated_at` | timestamptz NOT NULL DEFAULT now() | |

### `academy.study_windows`

| column | type | rule |
|---|---|---|
| `id` | uuid PK DEFAULT gen_random_uuid() | |
| `user_id` | uuid NOT NULL | FK `ON DELETE CASCADE` |
| `weekday` | smallint NOT NULL | `BETWEEN 0 AND 6` (0 = Monday) |
| `start_minute` | smallint NOT NULL | `BETWEEN 0 AND 1439` |
| `end_minute` | smallint NOT NULL | `BETWEEN 1 AND 1440`, `end_minute - start_minute >= 15` |
| `created_at` | timestamptz NOT NULL DEFAULT now() | |

- Index: `(user_id, weekday, start_minute)`.
- Overlaps on the same weekday and the 21-window limit are checked in the service. Don't add an exclusion constraint: it needs `btree_gist`, a new extension.

### `academy.learner_preferences`: replace three CHECKs, widening only

- `learner_preferences_focus_check` becomes `focus_minutes BETWEEN 5 AND 120`.
- `learner_preferences_break_check` becomes `break_minutes BETWEEN 1 AND 30`.
- `weekly_session_target` becomes `DROP NOT NULL`, and `learner_preferences_weekly_check` becomes `weekly_session_target IS NULL OR weekly_session_target BETWEEN 1 AND 28`.
- Every existing row already satisfies the new rules (12/25/50, 3/5/10 and 1–14 sit inside the new ranges). Do it as `DROP CONSTRAINT` + `ADD CONSTRAINT`. State that reasoning in the PR body.
- `study_sessions_minutes_check` (5–240) is unchanged.

Fred has approved altering these three constraints and this one column. No other existing constraint, column or index changes.

## 3. Endpoints

### Profile: `GET /api/v1/academy/me/profile`

Returns:

```json
{
  "displayName": "…",
  "email": "<the learner's own email, unmasked>",
  "bio": "", "learningGoal": "", "situation": null, "location": "",
  "links": { "github": null, "linkedin": null, "website": null },
  "timeZone": "Africa/Nairobi",
  "windows": [{ "id": "…", "weekday": 0, "start": "19:00", "end": "21:00" }],
  "summary": { "courses": 2, "lessonsCompleted": 14, "focusMinutesThisWeek": 95, "sessionsThisWeek": 3, "weeklyTarget": 4 }
}
```

- `GET` never writes. With no profile row, it returns the defaults.
- `summary` is computed from the learner's own rows, and "this week" means the learner's time zone.

### Profile: `PATCH /api/v1/academy/me/profile`

- **Body:** any of `bio`, `learningGoal`, `situation` (or null), `location`, `links.{github,linkedin,website}` (https URL or null), `timeZone`.
- **Text:** trimmed; an empty string clears a field.
- **Bounds:** the same as the database.
- **Errors:** 422 with a field map, as existing DTO errors do.
- **Writes:** upsert.

### Study windows: `PUT /api/v1/academy/me/study-windows`

- **Body:** `{ "windows": [{ "weekday": 0-6, "start": "HH:MM", "end": "HH:MM" }] }`.
- **Times:** `end` may be `"24:00"`. A window can't cross midnight; the learner adds two.
- **Validation:** at most 21 windows; at least 15 minutes each; no overlap on the same weekday.
- **Write:** replace-all in one transaction: delete the old rows, then insert the new ones.
- **Returns:** the saved list sorted by weekday, then start.
- **Times are wall-clock times in the profile's `timeZone`,** so changing the zone keeps "19:00" as 19:00.

### Preferences: `PATCH /api/v1/academy/me/preferences` and onboarding

- `focusMinutes`: int 5–120.
- `breakMinutes`: int 1–30.
- `weeklySessionTarget`: int 1–28 or `null` ("No target").
- Update `UpdatePreferencesDto`, `OnboardingDto`, `PreferencePatch` and the domain.
- Replace `FOCUS_MINUTES` / `BREAK_MINUTES` lists with:
  - `FOCUS_RANGE = { min: 5, max: 120 }` and `BREAK_RANGE = { min: 1, max: 30 }`;
  - `FOCUS_PRESETS = [12, 25, 50]`, `BREAK_PRESETS = [3, 5, 10]` and `SESSION_PRESETS = [25, 50, 75]`, exported for the UI.
- Every reader of `weeklySessionTarget` (overview, dashboard, week) must handle `null`: no target means no "x of y" figure, just the count.

### Sessions and blocks

- `PlanSessionDto.plannedMinutes`: int 5–240.
- `startBlock`: the minutes must sit in the kind's range, otherwise 422 `minutes: ["must be between 5 and 120"]`.
- The one-open-block rule, the row locks and the partial unique index stay exactly as they are.

### Finish a block early: `POST` (same prefix as the existing block routes in `study.controller.ts`) `…/blocks/:id/finish`

- **Owner only:** another user's block gives 404.
- **Running block:** `completedAt = now`.
- **Paused block:** `completedAt = pausedAt`. The paused time after `pausedAt` must not count. The recap formula `completedAt - startedAt - pausedTotalMs` stays correct this way.
- **Under 60 seconds:** if the focused time would be under 60 000 ms, set `cancelledAt = now` instead.
- **Returns:** the block view plus `"outcome": "completed" | "cancelled"`.
- **Idempotent:** an already completed or cancelled block returns its current view with 200.
- **Breaks:** works the same, and break minutes don't count anywhere, as today.
- **Existing routes:** `completeBlock` (end at 0:00) and `cancel` are unchanged.

### Week in the learner's zone

- Add a pure `weekStartInZone(now, timeZone)` to `domain/study.ts`, using `Intl.DateTimeFormat` only (no new dependency).
- Bucket `minutesByWeekday` in that zone.
- **Unit tests:**
  - Sunday 22:30 UTC is Monday 01:30 in Africa/Nairobi;
  - a week that contains a DST change in Europe/London;
  - an invalid zone stored by mistake falls back to Africa/Nairobi.
- Every learner figure that says "this week" uses it. Staff aggregates (insights, outcomes, pilot metrics) stay UTC.

### Account (identity module, owner only)

**`PATCH /api/v1/auth/me`**

- Body `{ "displayName": string }`: 1–80 characters after trim, no control characters.
- Returns the same summary as `GET /auth/me`.

**`POST /api/v1/auth/password`**

- **Body:** `{ "currentPassword", "newPassword" }`.
- **Guards:** `ThrottlerGuard` (as login), plus the existing per-account lockout counting for a wrong current password.
- **Rules:** the new password goes through `domain/password-policy.ts` and must differ from the current one. Hash with the existing password service.
- **Effect:** on success, revoke every other session of the user and keep the current one. Returns 204.
- **MFA accounts:** an account with MFA enabled gets 409 `{ code: "mfa_account", message: "Change this password from Frixel Admin" }`, so staff security flows stay where they are.
- **Errors:** a wrong current password gives 422 `currentPassword: ["is incorrect"]`, with the same timing as login.
- **Logging:** never log either password.

**`GET /api/v1/auth/sessions`**

- Returns `[{ id, createdAt, lastSeenAt, expiresAt, current }]` for the user's sessions that aren't revoked or expired.
- Nothing about device, IP or user agent: it isn't stored, and this slice doesn't start storing it.

**`POST /api/v1/auth/sessions/revoke-others`** and **`DELETE /api/v1/auth/sessions/:id`**

- Both return 204.
- Another user's id gives 404.
- The current session gives 409 `"Use Sign out for this device"`.

These are new routes. Session lifetime, cookie attributes, rotation and CSRF logic stay unchanged.

**Audit:** if identity already records security events for these kinds of actions, follow that. Otherwise don't add a new cross-module import, and note it in RUNLOG.

### Feedback status: `GET /api/v1/academy/me/feedback?cursor=…`

- Returns the learner's own pilot feedback, newest first, 20 per page: `[{ id, text, page, createdAt, status, updatedAt }]`.
- `status` mapping: `new` → `received`, `planned` → `planned`, `done` → `done`, `wont_do` → `not_planned`.
- `updatedAt` is `triaged_at ?? created_at`.
- Never returns `staff_note`, `triaged_by` or any staff identity.

## 4. Data rights (extends slice D)

- **Self-export:** `DataRightsService.exportForOwner` adds `profile` and `studyWindows` sections.
- **Staff export:** `POST /admin/people/:id/export` must **not** include them. Add their keys (`bio`, `learning_goal`, `situation`, `location`, `github_url`, `linkedin_url`, `website_url`, `time_zone`, `study_windows`, `weekday`, `start_minute`) to the ADR-0017 tripwire in `test/support/learner-private.ts`. Check that `/admin/people/:id` and every staff route still pass it.
- **Erasure:** deletes both tables' rows in the same transaction. The existing `information_schema` erasure test must pass without adding them to its kept list.

## 5. Learner app (apps/web)

### Routes

- New: `/learn/profile`.
- Existing, changed: `/learn/portfolio`, `/learn/study` (timer), the dashboard `/learn`, onboarding `/learn/welcome` or `/learn/start` (where durations are chosen).

### Profile page, five sections, in this order

1. **About you:** display name, bio, learning goal, situation, location, links. Each field has a character counter where bounded.
2. **Study preferences:**
   - focus and break length: presets as chips plus a number input with the range shown;
   - default method;
   - weekly target, with "No target";
   - plain reading, paper theme, read-aloud code;
   - time zone: a searchable select, defaulting to the browser's zone on first save.
3. **Study times:** the week as seven rows (a list on compact). Add, edit and remove windows; overlaps are shown inline before saving. One Save.
4. **Portfolio and data:**
   - portfolio status (Not set up / Private / Public / Hidden by Frixel) with Copy link;
   - "Download my data", which calls `/academy/me/export` and saves the file; on 429, show "Try again in a few minutes";
   - Your feedback (part E5).
5. **Account:**
   - email (read-only);
   - change password (hidden for `mfa_account`, with the admin message);
   - signed-in sessions with "Sign out other devices";
   - Sign out.

**Summary card:** the summary sits at the top as a compact card (courses, lessons done, minutes and sessions this week against the target).

### Reached from

- the avatar menu ("Profile", above Sign out);
- a "Profile" entry in the sidebar footer area, not as a seventh main nav item.

### Timer

- Choosing length: presets plus "Custom" (number input) for focus and break.
- "I'm done" on a running or paused focus block calls `finish`, with a short confirmation: "Log 18 min and finish?".
- Under one minute: "Too short to count; block cancelled".
- Plan session: presets 25/50/75 plus custom 5–240.

### Dashboard

- One line: "Next study window: Wed 19:00–21:00" or "Now: your study window until 21:00".
- No line when there are no windows.
- No nagging.

### Portfolio

**Nav:** Portfolio is a nav item after Journal.

**Compact bottom nav:** if it would exceed five items, Journal, Method trial and Portfolio move into a "More" sheet.

**Page states:**
- *empty*, with the CTA "Nothing to share yet: start your capstone" linking to the capstone list;
- *private*;
- *public*:
  - full URL in mono;
  - **Copy link** (Clipboard API, falling back to select-and-copy) with "Copied" announced in an `aria-live` region;
  - **Preview** opens the public page in a new tab with `rel="noopener"`;
- *hidden*, which shows the hidden notice instead of the link.

**Hidden notice:** a warning-tone notice above the editor, "Hidden by Frixel for review: <reason>". Copy and Preview are disabled while hidden.

### Feedback (E5)

Within Portfolio and data: a list of the learner's feedback with a status pill and date. Empty state: "You haven't sent feedback yet."

## 6. UI consistency and responsiveness (E4)

### Audit first

Before fixing anything, screenshot every learner page signed in with a seeded learner:

- **Pages:** dashboard, study, plan, review, map, journal, method, portfolio, profile, a course, a lesson, a guide, a capstone, welcome, start.
- **Widths:** 360, 390, 768, 1024 and 1440.
- **Themes:** both paper themes, and Plain reading on.
- **Storage:** save the screenshots to a gitignored folder.
- **Inventory:** write a findings table in RUNLOG with columns page, width, problem, rule broken, fix.

### Rules to check against (the existing learner shell sets them)

- **Container and gutter:** one page container width and one gutter (`gutter`, `max-w-*` as the shell uses).
- **Breakpoints:** the learner breakpoints only (the `medium` 600 / `expanded` 1024 custom variants), not a mix of `sm`/`md`/`lg` and custom ones.
- **Headings:** one scale. Page title, section title and card title look the same on every page.
- **Cards:** one card style (radius, border token, padding), one button set (primary, secondary, ghost), targets of at least 44 px.
- **Colours:** tokens only. Replace hard-coded colours such as `text-[#B5B5B5]` in `nav-items.tsx` with the matching token, and make sure contrast still passes.
- **Overflow:** no horizontal scroll at 360. Tables become stacked rows on compact. Long code, URLs and emails wrap or scroll inside their own box.
- **States:** consistent loading, empty and error states (one pattern).
- **Focus:** a visible focus ring everywhere.
- **Motion:** respect `prefers-reduced-motion`.

### Fix scope

- Fix in learner components or learner-scoped classes.
- A shared component used by `(site)` may only change in ways that leave `(site)` pages pixel-identical. Prove it with before and after screenshots of the homepage at 390 and 1440.
- `globals.css` may gain learner-scoped rules. Existing token values and meanings don't change.

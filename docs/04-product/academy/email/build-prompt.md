# Frixel email and alerts (Academy and company site): brief, contract and build prompt

**Status:** Approved for build by Fred, 2026-11-13
**Branch:** `feat/frixel-email`, one PR against `main`
**Runs:** before slice E (whose ADR becomes 0024)
**Builds on:** ADR-0002, ADR-0004, ADR-0012, ADR-0017, ADR-0019, ADR-0020, ADR-0022, and the existing onboarding flow (`onboarding.service.ts` `decide`, `createInvite`, `reissueInvite`; `access-request.service.ts` `submit`)

## Goal

Frixel is about to promote the Academy on social media. Every applicant gets an answer automatically, and Fred hears about every request at once:

| Event | Who | Channel | Content |
|---|---|---|---|
| Access request stored (a new row, not a duplicate) | Applicant | Email | "We got your request. We review requests within 48 hours." |
| Access request stored | Fred | Telegram | First name, course, experience level, and a link to the request in the admin. **No email address, no motivation text.** |
| Request approved (single or batch) | Applicant | Email | The invite link, its expiry and the course |
| Invite created or reissued from Invites | Invitee | Email | The invite link and its expiry |
| Request rejected | Applicant | Email | A short, polite note. **Never the staff reason.** |
| Learner feedback received | Fred | Telegram | "New feedback on <page>" and a link to Feedback. **No feedback text.** |
| Company contact form sent (a new lead) | Visitor | Email | "Thanks, we got your message. We reply within 2 working days." Branded Frixel Labs. |
| Company contact form sent | Fred | Telegram | First name, organisation, stage, and a link to the lead in the admin. **No email address, no message text.** |

Copy link in the admin stays as a fallback. The company contact form stops opening the visitor's email app (mailto) and posts to the API instead, so enquiries land in a new admin page, **Website → Leads**.

## Decisions (Fred, 2026-11-13)

| Decision | Choice |
|---|---|
| Email provider | The Gmail API over HTTPS from the Frixel Labs Gmail, with the `gmail.send` scope only. There's no domain yet, and Render's free plan blocks SMTP. It sits behind an `EmailProvider` interface, so Resend replaces it later through `EMAIL_PROVIDER` once a domain exists. |
| Staff alerts | A Telegram bot message to Fred |
| Reliability | A transactional outbox in PostgreSQL. The message row is written in the same transaction as the business change, and delivery is retried with backoff. |
| Dependencies | None new. Use Node `fetch` and `crypto`, and hand-build the MIME message. |
| Privacy | People are emailed only about their own request or enquiry. No marketing. Both privacy notices name Google (Gmail) and Telegram as providers. |
| Branding | One shared Frixel Labs email layout. Academy emails come from "Frixel Academy", company emails from "Frixel Labs", both through `GMAIL_SENDER`. |

## Contract (binding)

### 1. ADR-0023: Outbound messages (transactional outbox)

Write `docs/02-adr/0023-outbound-messages.md`, status *Accepted (Fred, 2026-11-13)*. It records:

- the outbox pattern and why it was chosen (the portfolio's fire-and-forget background task loses messages);
- the provider boundary;
- Gmail now, Resend later;
- the payload encryption at rest;
- retention;
- data minimisation for Telegram;
- the Render free-plan sleep caveat (below);
- the new `site` module and schema that own company-site leads (section 12), and the shared email layout.

Update the ADR README index.

**Slice E's ADR moves to 0024.** Its docs in `docs/04-product/academy/learner-e/` already say so. If the committed copies on `main` still say 0023, commit the updated ones from the working tree in this PR.

### 2. Migration (additive, `--create-only`, reviewed SQL)

**`platform.outbound_messages`**

| column | type | rule |
|---|---|---|
| `id` | uuid PK DEFAULT gen_random_uuid() | |
| `channel` | text NOT NULL | `IN ('email','telegram')` |
| `kind` | text NOT NULL | `IN ('request_received','request_approved','request_rejected','invite_issued','staff_new_request','staff_new_feedback','lead_received','staff_new_lead','test')` |
| `dedupe_key` | text NOT NULL UNIQUE | For example `request_received:<request id>`, or `invite_issued:<invite id>:<issue n>`. Enqueueing twice is a no-op. |
| `payload` | bytea NULL | Encrypted JSON `{to, subject, text, html}` or `{text}`. Set to NULL once the message is sent or dead. |
| `recipient_hint` | text NOT NULL | A masked address (`fr…@gmail.com`) or `staff`. Never the full address. |
| `status` | text NOT NULL DEFAULT 'pending' | `IN ('pending','sending','sent','dead')` |
| `attempts` | int NOT NULL DEFAULT 0 | `BETWEEN 0 AND 10` |
| `next_attempt_at` | timestamptz NOT NULL DEFAULT now() | |
| `last_error` | text NULL | `<= 300` characters: a provider status code and error code only, never a body or address |
| `sent_at` | timestamptz NULL | |
| `created_at` | timestamptz NOT NULL DEFAULT now() | |

- Index: `(next_attempt_at) WHERE status = 'pending'`.
- Platform owns the table. Platform still imports no other module; Academy and Identity call platform's exported `OutboxService`.

### 3. Encryption

- **Cipher:** the payload is AES-256-GCM.
- **Key:** HKDF-SHA256 derived from `MFA_ENCRYPTION_KEY`, with info `frixel-outbox-v1`. Reuse the pattern in `identity/domain/mfa-crypto.ts`, and put the HKDF in a small platform crypto helper.
- **Why encrypt:** invite emails carry the raw invite token. The token must never sit in the database in plaintext.
- **Missing key:** if `MFA_ENCRYPTION_KEY` isn't set, the outbox refuses to enqueue email kinds that carry a link (it logs a warning), and the admin falls back to Copy link. It doesn't throw inside the business transaction.

### 4. Environment variables (added to `core/config/env.ts`, all optional, validated, never logged)

| Variable | Meaning |
|---|---|
| `EMAIL_PROVIDER` | `gmail` \| `log` \| `none`. Default `log` outside production and `none` in production. `log` writes only kind and masked recipient. |
| `GMAIL_SENDER` | The From address (the Frixel Gmail). The display name is fixed: "Frixel Academy". |
| `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN` | OAuth credentials (scope `gmail.send`) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` | Staff alerts. If unset, Telegram messages aren't enqueued. |
| `ACADEMY_ADMIN_URL` | Optional. The admin origin used for links in Telegram alerts. |

`EMAIL_PROVIDER=gmail` without all four Gmail variables fails startup validation, naming the variable but not its value.

### 5. Providers (`platform/providers/`)

**`GmailProvider`**

- Exchanges the refresh token at `https://oauth2.googleapis.com/token` and caches the access token until 60 seconds before it expires.
- Sends `POST https://gmail.googleapis.com/gmail/v1/users/me/messages/send` with `{raw: base64url(MIME)}`.
- The MIME is `multipart/alternative`: UTF-8 text and HTML parts, and a subject encoded as `=?UTF-8?B?…?=`.
- `To`, `From`, `Subject` and `Reply-To` are rejected if they contain CR or LF (header injection). Addresses pass a strict email check.
- Treats 2xx as sent.
- 401 means the token was revoked: the message is retried and an error is logged, `gmail_auth_failed` without the token.
- 429 and 5xx are retryable. Other 4xx mean the message is dead.

**`TelegramProvider`**

- `POST https://api.telegram.org/bot<token>/sendMessage` with `parse_mode: HTML` and escaped text.
- 429 is retried, honouring `retry_after`.

**Both providers:**

- 10-second timeout, a minimal `User-Agent`.
- Never log the URL with the token, or any request or response body.

### 6. Delivery

- **Enqueue:** `OutboxService.enqueue(tx, message)` inside the caller's transaction, after the business write.
- **Immediate send:** after commit, the caller triggers `outbox.kick()`, a fire-and-forget attempt for that message, so the applicant usually gets the email within seconds.
- **Poller:**
  - one in-process interval every 30 seconds (`OutboxWorker`, started on app bootstrap and not in tests unless enabled);
  - it claims up to 10 due rows with `UPDATE … SET status='sending' WHERE id IN (SELECT id FROM platform.outbound_messages WHERE status='pending' AND next_attempt_at <= now() ORDER BY next_attempt_at LIMIT 10 FOR UPDATE SKIP LOCKED) RETURNING …`, so two instances never send the same row;
  - a row stuck in `sending` for more than 5 minutes goes back to `pending`.
- **Backoff:** attempt n waits 1 minute, then 5 minutes, 30 minutes, 2 hours and 6 hours. After 6 attempts the message is `dead`.
- **Daily cap:**
  - at most 400 emails per Nairobi day, under Gmail's 500 limit (use `platform/domain/nairobi-days.ts`);
  - past the cap, messages stay `pending` until the next day, with `last_error = 'daily_cap'`.
- **Retention:**
  - `payload` becomes NULL when a message is sent or dead;
  - rows older than 90 days are deleted by the poller, at most once an hour.
- **Render free plan:** Render puts the service to sleep after it has been idle for a while. The poller sleeps with it, and the next request wakes it, which is fine for a pilot. Document this in the ADR and the runbook.

### 7. Wiring (inside the existing transactions)

- **`AccessRequestService.submit`:**
  - replace `createMany … skipDuplicates` with an insert that tells "inserted" from "duplicate", for example `createMany` then a lookup by the unique key, or a raw `INSERT … ON CONFLICT DO NOTHING RETURNING id` with parameters;
  - enqueue `request_received` and `staff_new_request` **only for a new row**;
  - the response stays exactly as it is today (202 `{accepted: true}`) for new rows, duplicates and the honeypot, so the form still can't reveal who has applied;
  - the honeypot never enqueues anything.
- **`OnboardingService.decide`:**
  - approve enqueues `request_approved` with the invite link;
  - reject enqueues `request_rejected`;
  - batch decisions use the same path.
- **`createInvite` and `reissueInvite`** enqueue `invite_issued`. The dedupe key includes the new invite's id, so a reissue sends a new email.
- **The pilot feedback service** enqueues `staff_new_feedback`.
- **Response field:** add `email: 'queued' | 'not_configured'` to the approve and invite responses, so the admin can say "Invite emailed" or "Email isn't set up: copy the link".

### 8. Templates (`platform/templates/`, pure functions, unit tested)

- **One layout for all of Frixel Labs:** `renderEmail({ brand: 'labs' | 'academy', … })`. The brand sets the From display name ("Frixel Labs" or "Frixel Academy"), the wordmark in the header and the privacy link in the footer (`/privacy` or `/academy/privacy`). Every message kind uses this one layout; no kind builds its own HTML.

- **Structure:** every email has a plain-text part and a simple HTML part: a black header with the Frixel lime accent, a white body for readability in email clients, Inter falling back to Arial.
- **Escaping:** every value is HTML-escaped; links go through `URL` and must be https.
- **Footer:** one line saying why they got it ("…because you asked to join Frixel Academy" or "…because you contacted Frixel Labs"), plus the brand's privacy link.
- **Voice:** plain and short, per the brand voice. No hype.

### 9. Admin

- **Permissions:**
  - new `platform.messages:read` and `platform.messages:write`, admin only;
  - add them to PERMISSIONS and ROLE_PERMISSIONS and update the permission tests;
  - add a registry nav item **Messages** in the platform area.
- **Endpoints:**
  - `GET /admin/messages?status=` returns a keyset-paginated list: kind, channel, masked recipient, status, attempts, last error, created and sent times. Never the payload.
  - `POST /admin/messages/:id/retry` moves a dead message back to pending, if its payload still exists. Dead rows have no payload, so they return 409 `"This message can't be resent: issue a new invite instead"`.
  - `POST /admin/messages/test` with body `{channel: 'email'|'telegram'}` sends a test email to `GMAIL_SENDER` itself, or a Telegram test to the staff chat. Throttled to 5 per 10 minutes, and audited.
- **Audit:** every write is audited in the same transaction, without addresses.
- **UI:**
  - a Messages page (DataTable, status tabs, StatusPill) with a **Send test email** and **Send test Telegram** toolbar;
  - on Access requests and Invites, the success toast says "Invite emailed" or "Email isn't set up: copy the link", and Copy link stays.

### 10. Web

- **Request-access success message:** "Thanks. We've sent a confirmation to your email; we review requests within 48 hours. Check your spam folder if you don't see it."
- **`/academy/privacy` and `/privacy`:**
  - add Google (Gmail, for emails about your request) and Telegram (internal alerts to the team; no email address or message text) as service providers;
  - state the retention: message content deleted once sent, delivery records kept 90 days;
  - keep the rest of each notice as it is;
  - cite the Kenya Data Protection Act, 2019, never "2022".

### 11. Tests

**Unit**

- MIME builder: UTF-8 subject; header injection refused.
- Templates: escaping; https-only links.
- Backoff schedule; daily cap; encrypt and decrypt.
- Provider error mapping (2xx, 401, 429, 5xx, other 4xx), with `fetch` stubbed.

**e2e** (fake providers injected through DI that record calls)

- **Enqueue rollback:** a failing audit write means no outbox row.
- **Request outcomes:**
  - a new request produces one `request_received` and one `staff_new_request`;
  - a duplicate request and the honeypot produce none, with an identical response;
  - approve, reject, batch, create invite and reissue each produce the right kind.
- **Dedupe:** the same key twice gives one row.
- **Encryption at rest:** the raw invite token doesn't appear anywhere in `platform.outbound_messages`. Read the bytes and search for it.
- **Retention:** the payload is NULL after send and after dead.
- **Claiming:** two concurrent poller ticks send each message exactly once.
- **Daily cap:** holds messages back.
- **Telegram minimisation:** the Telegram text never contains the applicant's email or motivation.
- **Admin routes:** 401, 403 for learners and 403 for instructors; no payload in responses; retry 409; test send audited and throttled.
- **Existing tests:** the ADR-0017 tripwire and the masking walk extended to the new routes.

**Playwright:** the Messages page renders; Send test email shows its result; the request-approve toast reads "Invite emailed"; axe at 1440 and 390.

**CI:** every test runs on GitHub (`ci-ok`). Nothing heavier than typecheck and lint runs locally.

### 12. Company contact form → Website leads

**Module and data.** A new `site` module owns enquiries from the company website, in a new `site` schema; add it to the Prisma datasource `schemas` list. Module rules as usual: other modules don't touch its tables, and it uses platform's exports only.

**`site.leads`** (additive migration, the same one as section 2)

| column | type | rule |
|---|---|---|
| `id` | uuid PK DEFAULT gen_random_uuid() | |
| `name` | text NOT NULL | 1–120 characters |
| `email` | citext NOT NULL | ≤ 254 |
| `organisation` | text NULL | ≤ 120 |
| `building` | text NOT NULL | 10–2000 |
| `stage` | text NOT NULL | one of the five stages in `contact-form.tsx` `STAGES`, stored as slugs |
| `need` | text NOT NULL | 10–2000 |
| `context` | text NULL | the contact context slug (`?engagement=`), ≤ 60 |
| `consent_at` | timestamptz NOT NULL | |
| `ip_hash` | text NOT NULL | salted SHA-256, the same helper and salt as access requests |
| `window_bucket` | text NOT NULL | the same 30-day bucket idea as access requests |
| `status` | text NOT NULL DEFAULT 'new' | `IN ('new','contacted','closed')` |
| `staff_note` | text NOT NULL DEFAULT '' | ≤ 1000 |
| `updated_at`, `created_at` | timestamptz NOT NULL DEFAULT now() | |

- Unique `(email, window_bucket, md5(building || need))`: an identical resubmission is a duplicate.
- Index `(status, created_at DESC)`.

**Public endpoint: `POST /api/v1/site/leads`**

- Same protections as the access request: class-validator DTO mirroring the form's rules, consent required, the honeypot field (`website`), the existing CSRF origin check, and the per-IP-hash limit (5 an hour, then 429 with `Retry-After`).
- Always answers 202 `{accepted: true}` for a new lead, a duplicate and the honeypot.
- A new row enqueues `lead_received` (brand `labs`) and `staff_new_lead`, in the same transaction.

**Web: `features/contact-form.tsx`**

- Submits to the endpoint with `fetch`, keeping the current fields, validation messages and accessibility.
- Success: "Thanks, we got your message. We've emailed you a confirmation and will reply within 2 working days."
- If the API is unreachable or answers 5xx, show the error and a plain "or email us directly" mailto link (the existing `buildMailto` helper) as the fallback, so no enquiry is lost.
- 429: "Too many messages from your network. Try again in an hour, or email us directly."

**Admin**

- Permissions `site.leads:read` and `site.leads:write`, admin only.
- The registry's Website → Leads item becomes available with `site.leads:read`, and the Website area shows in the switcher again (it now has a page).
- `GET /admin/site/leads?status=&search=` (keyset-paginated, masked emails), `GET /admin/site/leads/:id`, and `POST /admin/site/leads/:id/status` with `{status, note?}`, audited without the message text.
- **Reply by email:** an audited reveal (`site.lead.email_revealed`) that returns the full address for 30 seconds and opens a mailto to it, the same pattern as access requests.
- **Delete lead:** a level-2 ConfirmDialog with a reason, audited (`site.lead.deleted`, no content), for a deletion request under the Data Protection Act, 2019.
- **Retention:** the outbox poller deletes leads 12 months after their last update, at most once a day.
- The Home page counts new leads the way it counts pending requests (a `new_leads` badge).

**Privacy:** `/privacy` no longer says enquiries only arrive by email. It describes the form: what is stored, why, the 12-month retention, the providers, and how to ask for deletion.

### 13. Tests for section 12

- e2e: a new lead stores one row and enqueues one `lead_received` (brand `labs`) and one `staff_new_lead`; a duplicate and the honeypot store and enqueue nothing, with an identical 202; the rate limit returns 429; consent is required; the CSRF check applies.
- The Telegram text for a lead never contains the email or the message text.
- Admin: 401, 403 for learners and instructors, list masking, status change audited, reveal audited, delete audited, retention purge deletes only expired rows.
- Playwright (admin): the Leads page, a status change, reply-by-email reveal; axe at 1440 and 390.
- Web unit tests for the contact form: success, the fallback mailto on a 5xx, the 429 message.

### 14. STOP

Stop if:

- anything beyond the new `site` schema, its table and `platform.outbound_messages` would be added to the database;
- a change would alter an existing column, constraint or index, or change session, cookie, CSRF, CORS or step-up behaviour;
- a new dependency is needed;
- the duplicate-insert change can't keep the 202 response identical;
- anything would need production access or real credentials (tests use fakes only);
- the attribution check prints anything.

---

## Fred: steps

**Before launching**

- Merge everything open.
- Your Render variables are already set.
- Run `claude` in the repo, switch to auto mode, and paste the prompt below.

**After the PR is merged**

1. Apply the migration, the usual way:
   ```zsh
   cd ~/Dev/Projects/Personal/frixel-labs && git switch main && git pull --ff-only
   cd apps/api
   read -s "DATABASE_URL?Neon URL: " && export DATABASE_URL
   npm run db:migrate:status && npm run db:migrate:deploy
   unset DATABASE_URL
   ```
2. **Admin → Messages → Send test email**, then check the Frixel Gmail inbox. **Send test Telegram**, then check your phone.
3. Submit a real access request from the website with your personal email. You should get the confirmation email, and your phone should ping.
4. Send the company contact form with your personal email. You should get a Frixel Labs confirmation and a ping, and the enquiry appears in **Website → Leads**.

## The prompt (paste into Claude Code, auto mode)

```text
ROLE
You are the engineer building "Frixel email and alerts" in the frixel-labs monorepo
(~/Dev/Projects/Personal/frixel-labs): a transactional outbox, a Gmail API email provider and a Telegram alert
provider in the platform module, wired into access requests, invites, feedback and a new company-site leads flow, with admin Messages and
Leads pages and one shared Frixel Labs email layout.
Work ALONE in AUTO MODE on ONE branch, feat/frixel-email, and open ONE PR against main. Stop only for the
STOP conditions. Fred approved the contract in docs/04-product/academy/email/build-prompt.md, this branch, the
push and the PR; that covers what AGENTS.md §10 and CLAUDE.md ask you to confirm, nothing beyond it.

READ FIRST
1. AGENTS.md, CLAUDE.md, .claude/rules/*, .claude/skills/* (plan-feature, database-change, implement-feature,
   review-change).
2. docs/04-product/academy/email/build-prompt.md (the contract, sections 1-14). RUNLOG.md in that folder if it
   exists (then RESUME from its last entry).
3. ADRs 0004, 0012, 0017, 0019, 0020, 0022 and docs/02-adr/README.md.
4. apps/api: core/config/env.ts and app-config.ts, modules/platform/** (index.ts, audit.service.ts, domain/*
   especially mask-email.ts, nairobi-days.ts, redact.ts), identity/domain/mfa-crypto.ts,
   modules/academy/services/access-request.service.ts, onboarding.service.ts, study/feedback.service.ts,
   modules/admin/** (controllers and the registry), identity/domain/permissions.ts, products.config.ts,
   prisma/schema/*.prisma and recent migrations, test/support/* and the admin e2e specs.
5. apps/admin/src (shell, primitives, requests and invites pages, lib/api.ts, lib/types.ts, e2e/*).
6. apps/web: app/(academy)/(marketing)/academy/request-access, academy/privacy, app/(site)/privacy,
   app/(site)/contact, features/study/access-request-form.tsx, features/contact-form.tsx,
   features/contact-contexts.ts, lib/mailto.ts. node_modules/next/dist/docs/ before changing either Next.js app.

STEP 0 (only if RUNLOG.md does not exist)
- Check yourself: git status clean apart from docs/04-product/academy/email/ and
  docs/04-product/academy/learner-e/ (the slice E docs with the ADR renumbered to 0024: commit them in this PR's
  first commit); git config user.email set; the commit-msg hook exists in "$(git rev-parse --git-path hooks)";
  ~/.claude/settings.json has empty commit and pr attribution; the local database is up (docker compose up -d
  if not; never print apps/api/.env). If a check fails, STOP with a question.
- git fetch origin && git switch main && git pull --ff-only && git switch -c feat/frixel-email
- Create docs/04-product/academy/email/RUNLOG.md and commit both folders:
  "docs(academy): email and alerts brief; slice E ADR renumbered to 0024".

WORK, IN ORDER
1. ADR-0023 and the README index.
2. Migration (database-change skill), env vars, the crypto helper, providers, OutboxService, OutboxWorker.
3. Templates.
4. Wiring into submit, decide, createInvite, reissueInvite and feedback, inside the existing transactions.
5. Admin endpoints, permissions and registry; then the admin Messages page and the toast changes.
6. The site module and leads (contract section 12): endpoint, admin Leads page, contact form change.
7. Web copy and the two privacy notices.
8. Tests as contract sections 11 and 13.

TESTS RUN ON GITHUB CI ONLY (Fred's rule)
- Do NOT run unit tests, e2e, Playwright or builds locally. Locally you may run only typecheck and lint (seconds),
  and the local database only for prisma migrate dev --create-only.
- Push early and after each meaningful step; read the run with gh run list / gh run view --log-failed; fix and
  push again until ci-ok is green. Report CI results, never local ones.
Commits: feat(api): ..., feat(admin): ..., feat(web): ..., test(api): ..., docs(adr): ...

PULL REQUEST
- git log main..HEAD --format='%an <%ae>%n%B' | grep -iE 'co-authored-by|generated with|claude\.ai|anthropic|noreply@'
  must print nothing; if it does, STOP (do not rewrite history).
- PR body: what it delivers, the migration SQL summarised, the env vars, the message kinds, how privacy is
  protected (encryption, masking, Telegram minimisation, retention), checks with real results (CI run link),
  what you could not verify (real Gmail and Telegram delivery: Fred tests after merge), risks, and Fred's
  after-merge steps from the contract. No attribution lines.
  gh pr view <n> --json body -q .body | grep -ciE 'generated with|claude\.ai|co-authored' must print 0.
- RUNLOG entry with the PR number; commit and push.

GIT RULES
Commits on feat/frixel-email, pushing it, opening and editing this PR. Never push main, merge, force-push,
rewrite history or touch other branches. No --author, no git config edits, no --no-verify.

STOP (RUNLOG question, commit, stop): the contract's section 14.

FINAL REPORT
PR link, what it delivers, CI result, what Fred must do after merging, risks.
```

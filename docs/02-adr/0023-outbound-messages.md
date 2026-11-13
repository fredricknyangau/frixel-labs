# ADR-0023: Outbound messages (transactional outbox), alerts, and company-site leads

**Status:** Accepted (Fred, 2026-11-13)
**Date:** 2026-11-13
**Relates to:** [ADR-0004](0004-backend-architecture.md), [ADR-0012](0012-data-access-prisma.md), [ADR-0017](0017-learner-data-exposure.md), [ADR-0019](0019-staff-authentication-and-permissions.md), [ADR-0020](0020-platform-audit-log.md), [ADR-0022](0022-academy-management-in-admin.md)
**Brief and contract:** [`docs/04-product/academy/email/build-prompt.md`](../04-product/academy/email/build-prompt.md)

## Context

Frixel is about to promote the Academy. Today an applicant gets no answer, an approved applicant gets an invite only if staff copy the link by hand, and Fred learns about a request only by opening the admin. The company contact form opens the visitor's mail app (`mailto:`), so an enquiry can vanish. The portfolio's earlier pattern for side effects, a fire-and-forget background task after the response, loses the message if the process dies or the provider is down. There is no domain yet, and Render's free plan blocks SMTP.

## Decision

### Outbox, not fire-and-forget

`platform.outbound_messages` holds every email and Telegram message. `OutboxService.enqueue(tx, message)` runs **inside the caller's transaction**, after the business write and next to its audit row, so a change and its message commit or roll back together. A unique `dedupe_key` (for example `request_received:<request id>`) makes enqueueing twice a no-op. After commit the caller calls `outbox.kick()`, a fire-and-forget first attempt, so the usual delay is seconds. An in-process `OutboxWorker` polls every 30 seconds and claims up to 10 due rows with `FOR UPDATE SKIP LOCKED`, so two instances never send one row. Rows stuck in `sending` for 5 minutes return to `pending`.

Retries back off at 1 minute, 5 minutes, 30 minutes, 2 hours and 6 hours. After 6 attempts the row is `dead`. 429 and 5xx are retryable; other 4xx are dead at once. At most 400 emails are sent per Nairobi day (under Gmail's 500); beyond that rows wait with `last_error = 'daily_cap'`.

### Provider boundary

`EmailProvider` and `TelegramProvider` are interfaces in `platform/providers/`. Nothing outside the platform module names Gmail or Telegram. Callers enqueue a message kind; they never call a provider.

### Gmail now, Resend later

The first email provider is the **Gmail API** over HTTPS from the Frixel Labs Gmail account, scope `gmail.send` only: an OAuth refresh token is exchanged for a short-lived access token and the message is sent as base64url MIME. No new dependency: Node `fetch` and `crypto`, and a hand-built `multipart/alternative` MIME message. Header values containing CR or LF are refused. When a domain exists, a Resend provider replaces it through `EMAIL_PROVIDER` with no caller change. `EMAIL_PROVIDER` is `gmail`, `log` (kind and masked recipient only) or `none`; the default is `log` outside production and `none` in production.

### Payload encryption at rest

The payload `{to, subject, text, html}` is AES-256-GCM encrypted. The key is HKDF-SHA256 derived from `MFA_ENCRYPTION_KEY` with info `frixel-outbox-v1`. This is mainly because invite emails carry the raw invite token, which must never sit in the database in plaintext. If the key is unset, kinds that carry a link are not enqueued (a warning is logged, never thrown inside the business transaction) and the admin falls back to Copy link.

### Retention

`payload` is set to NULL once a message is `sent` or `dead`. The poller deletes rows older than 90 days (at most hourly). So message content is deleted after sending, and delivery records (kind, masked recipient, status, times) are kept 90 days. `recipient_hint` is a masked address or `staff`, never a full address. `last_error` holds a provider status and error code only, never a body or address.

### Data minimisation for Telegram

Telegram is for Fred, not for applicants, and it leaves our infrastructure. Alerts carry a first name, a course or organisation, a level or stage, and a link into the admin. They never carry an email address, motivation, enquiry text or feedback text.

### Render free-plan sleep

Render sleeps an idle free service, and the poller sleeps with it. The next request wakes it and the poller then drains due rows. That is acceptable for a pilot: the first attempt also runs on `kick()` while the request is awake. On a paid plan or another host this caveat disappears. It is recorded in the runbook too.

### The `site` module and company-site leads

A new `site` module and Postgres schema `site` own enquiries from the company website (`site.leads`). The module follows the usual rules: other modules do not touch its tables, and it uses platform's exports only. The public endpoint `POST /api/v1/site/leads` has the same protections as access requests (validation, consent, honeypot, CSRF origin check, per-IP-hash limit of 5 per hour) and always answers 202 so the form cannot reveal who has written. A new lead enqueues `lead_received` (brand `labs`) and `staff_new_lead` in the same transaction. Leads are deleted 12 months after their last update. Staff reveal an address only through an audited call, as for access requests.

### One shared email layout

One pure function, `renderEmail({ brand: 'labs' | 'academy', ... })`, builds every email: a black header with the lime accent, a white body, Inter falling back to Arial, a one-line reason for receiving the message and the brand's privacy link. The brand sets the From display name ("Frixel Labs" or "Frixel Academy") and the privacy link. No message kind builds its own HTML. Every value is HTML-escaped and links must be https.

## Consequences

- Applicants and invitees get mail within seconds, and Fred hears of every request and lead at once. A provider outage delays messages; it never loses them or fails the user's request.
- The outbox adds one table, a poller and a provider pair to operate. Message content is encrypted, and only masked recipients are readable by staff.
- Gmail's 500 per day and its OAuth refresh token (revoked if the account's security changes) are real limits. A revoked token shows as retries and an admin test failure, not silent loss.
- Privacy notices must name Google (Gmail) and Telegram as providers. Both are updated in the same change.
- `MFA_ENCRYPTION_KEY` now protects two things. Rotating it makes undelivered encrypted messages undecryptable; they die and staff reissue invites.
- ADR-0004's module rules gain a fifth module (`site`) and ADR-0022's deferred "email paused" decision is resolved.

## Alternatives rejected

- **Fire-and-forget after response (the portfolio pattern):** loses messages on a crash or an outage.
- **SMTP:** blocked on Render's free plan, and needs a domain for deliverability.
- **Resend or SES now:** need a verified domain, which does not exist yet. Kept as the next provider.
- **A queue service (Redis, SQS):** a new piece of infrastructure for a few hundred messages a day (AGENTS.md section 4).
- **Plaintext payloads with a short retention:** the invite token would be readable from a database dump or backup.
- **Putting the email address and message text in Telegram:** convenient, but a third-party disclosure with no need.

## Reconsider when

- A domain exists (add Resend, move off the Gmail account).
- Volume nears 400 emails per day, or the poller needs several instances under load.
- The service moves off a sleeping free plan.
- Marketing mail is ever proposed: that is a different consent and a different ADR.

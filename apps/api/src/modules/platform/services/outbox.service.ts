import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { AppConfig } from '../../../core/config/app-config.js';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { afterFailure, CLAIM_BATCH, emailsRemainingToday, LEASE_MS, nextNairobiDayStart, RETENTION_DAYS } from '../domain/delivery-policy.js';
import { maskEmail } from '../domain/mask-email.js';
import { nairobiDayStart } from '../domain/nairobi-days.js';
import { decryptPayload, deriveOutboxKey, encryptPayload } from '../domain/outbox-crypto.js';
import { EMAIL_PROVIDER, TELEGRAM_PROVIDER, type EmailMessage, type EmailProvider, type SendResult, type TelegramProvider } from '../providers/types.js';
import type { RenderedEmail } from '../templates/layout.js';

export const MESSAGE_KINDS = ['request_received', 'request_approved', 'request_rejected', 'invite_issued', 'staff_new_request', 'staff_new_feedback', 'lead_received', 'staff_new_lead', 'test'] as const;
export type MessageKind = (typeof MESSAGE_KINDS)[number];
export type EnqueueResult = 'queued' | 'not_configured';

/** Origins a template needs to build links. */
export interface TemplateContext {
  /** Public site origin, for the privacy link in email footers. */
  siteUrl: string;
  /** Admin origin for Telegram links; undefined when ACADEMY_ADMIN_URL is unset (the alert then has no link). */
  adminUrl: string | undefined;
}

interface Claimed {
  id: string;
  channel: 'email' | 'telegram';
  kind: string;
  payload: Uint8Array | null;
  attempts: number;
  recipientHint: string;
}

export interface TickResult {
  sent: number;
  failed: number;
  dead: number;
  held: number;
}

/**
 * Transactional outbox (ADR-0023). `enqueueEmail`/`enqueueTelegram` run inside the CALLER's transaction, so a
 * business change and its message commit or roll back together. Delivery happens after commit (`kick`) and on a
 * poller (`OutboxWorker`). Payloads are AES-256-GCM encrypted and become NULL once sent or dead.
 */
@Injectable()
export class OutboxService {
  private readonly logger = new Logger(OutboxService.name);
  private key: Buffer | null | undefined;
  private warnedNoKey = false;
  private kicking = false;
  private kickAgain = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    @Inject(EMAIL_PROVIDER) private readonly email: EmailProvider,
    @Inject(TELEGRAM_PROVIDER) private readonly telegram: TelegramProvider,
  ) {}

  get context(): TemplateContext {
    return { siteUrl: this.config.inviteBaseUrl, adminUrl: this.config.adminUrl };
  }

  /** Null when MFA_ENCRYPTION_KEY is unset: nothing can be enqueued, because payloads are never stored in plaintext. */
  private outboxKey(): Buffer | null {
    if (this.key === undefined) {
      const master = this.config.mfaEncryptionKey;
      this.key = master ? deriveOutboxKey(master) : null;
    }
    return this.key;
  }

  emailEnabled(): boolean {
    return this.email.configured && this.outboxKey() !== null;
  }

  telegramEnabled(): boolean {
    return this.telegram.configured && this.outboxKey() !== null;
  }

  /**
   * Adds an email in the caller's transaction. Never throws for configuration or template problems (they must not
   * fail a business change): it returns `not_configured` and the admin falls back to Copy link. Enqueueing the same
   * `dedupeKey` twice stores one row and still reports `queued`.
   */
  async enqueueEmail(tx: DbClient, input: { kind: MessageKind; dedupeKey: string; to: string; build: (ctx: TemplateContext) => RenderedEmail }): Promise<EnqueueResult> {
    if (!this.email.configured) return 'not_configured';
    const key = this.outboxKey();
    if (!key) return this.noKey();
    let message: EmailMessage;
    try {
      const rendered = input.build(this.context);
      message = { to: input.to, subject: rendered.subject, text: rendered.text, html: rendered.html, fromName: rendered.fromName };
    } catch (error) {
      this.logger.warn(`email kind=${input.kind} not rendered: ${error instanceof Error ? error.name : 'error'}`);
      return 'not_configured';
    }
    await this.insert(tx, { channel: 'email', kind: input.kind, dedupeKey: input.dedupeKey, recipientHint: maskEmail(input.to), payload: encryptPayload(message, key) });
    return 'queued';
  }

  /** Adds a staff Telegram message in the caller's transaction. Not enqueued when Telegram is not configured. */
  async enqueueTelegram(tx: DbClient, input: { kind: MessageKind; dedupeKey: string; text: (ctx: TemplateContext) => string }): Promise<EnqueueResult> {
    if (!this.telegram.configured) return 'not_configured';
    const key = this.outboxKey();
    if (!key) return this.noKey();
    await this.insert(tx, { channel: 'telegram', kind: input.kind, dedupeKey: input.dedupeKey, recipientHint: 'staff', payload: encryptPayload({ text: input.text(this.context) }, key) });
    return 'queued';
  }

  private noKey(): EnqueueResult {
    if (!this.warnedNoKey) {
      this.warnedNoKey = true;
      this.logger.warn('MFA_ENCRYPTION_KEY is not set: outbound messages are not enqueued (payloads are never stored in plaintext)');
    }
    return 'not_configured';
  }

  private async insert(tx: DbClient, row: { channel: 'email' | 'telegram'; kind: MessageKind; dedupeKey: string; recipientHint: string; payload: Buffer }): Promise<string> {
    const id = randomUUID();
    // skipDuplicates = ON CONFLICT DO NOTHING on the unique dedupe_key: enqueueing twice is a no-op.
    await tx.outboundMessage.createMany({ data: [{ id, ...row, payload: new Uint8Array(row.payload) }], skipDuplicates: true });
    return id;
  }

  /** The id of a message by its dedupe key (used by the test-send endpoint). */
  async idForKey(dedupeKey: string, db: DbClient | PrismaService = this.prisma): Promise<string | null> {
    return (await db.outboundMessage.findUnique({ where: { dedupeKey }, select: { id: true } }))?.id ?? null;
  }

  /**
   * After commit: a fire-and-forget delivery pass so the usual delay is seconds. Concurrent kicks coalesce into at
   * most one running pass plus one rerun. Does nothing in tests (they call `tick` explicitly). Never throws.
   */
  kick(): void {
    if (this.config.isTest) return;
    if (this.kicking) {
      this.kickAgain = true;
      return;
    }
    this.kicking = true;
    void (async () => {
      try {
        do {
          this.kickAgain = false;
          await this.tick();
        } while (this.kickAgain);
      } catch (error) {
        this.logger.warn(`kick failed: ${error instanceof Error ? error.name : 'error'}`);
      } finally {
        this.kicking = false;
      }
    })();
  }

  /** One delivery pass: recover stale leases, enforce the daily cap, claim up to 10 due rows, send them. */
  async tick(now = new Date()): Promise<TickResult> {
    const result: TickResult = { sent: 0, failed: 0, dead: 0, held: 0 };
    const key = this.outboxKey();
    const channels = [...(this.email.configured ? ['email'] : []), ...(this.telegram.configured ? ['telegram'] : [])];
    if (!key || channels.length === 0) return result;

    // A row still `sending` after its lease (next_attempt_at, set when claimed) belongs to a crashed worker.
    await this.prisma.$executeRaw`UPDATE platform.outbound_messages SET status = 'pending' WHERE status = 'sending' AND next_attempt_at <= now()`;

    let remaining = Number.POSITIVE_INFINITY;
    let claimChannels = channels;
    if (channels.includes('email')) {
      const sentToday = await this.prisma.outboundMessage.count({ where: { channel: 'email', status: 'sent', sentAt: { gte: nairobiDayStart(now) } } });
      remaining = emailsRemainingToday(sentToday);
      if (remaining === 0) {
        const held = await this.prisma.$executeRaw`
          UPDATE platform.outbound_messages SET last_error = 'daily_cap', next_attempt_at = ${nextNairobiDayStart(now)}
          WHERE status = 'pending' AND channel = 'email' AND next_attempt_at <= now()`;
        result.held += held;
        claimChannels = channels.filter((c) => c !== 'email');
      }
    }
    if (claimChannels.length === 0) return result;

    const rows = await this.prisma.$queryRaw<Claimed[]>`
      UPDATE platform.outbound_messages
      SET status = 'sending', next_attempt_at = now() + make_interval(secs => ${LEASE_MS / 1000})
      WHERE id IN (
        SELECT id FROM platform.outbound_messages
        WHERE status = 'pending' AND next_attempt_at <= now() AND channel = ANY(${claimChannels}::text[])
        ORDER BY next_attempt_at
        LIMIT ${CLAIM_BATCH}
        FOR UPDATE SKIP LOCKED)
      RETURNING id::text AS id, channel, kind, payload, attempts, recipient_hint AS "recipientHint"`;

    for (const row of rows) {
      if (row.channel === 'email') {
        if (remaining <= 0) {
          await this.prisma.$executeRaw`UPDATE platform.outbound_messages SET status = 'pending', last_error = 'daily_cap', next_attempt_at = ${nextNairobiDayStart(now)} WHERE id = ${row.id}::uuid AND status = 'sending'`;
          result.held += 1;
          continue;
        }
        remaining -= 1;
      }
      this.tally(result, await this.process(row, key, now));
    }
    return result;
  }

  /** Claims and sends ONE pending message now (the admin test send). Returns its final state. */
  async deliverOne(id: string, now = new Date()): Promise<{ status: string; lastError: string | null }> {
    const key = this.outboxKey();
    if (key) {
      const rows = await this.prisma.$queryRaw<Claimed[]>`
        UPDATE platform.outbound_messages
        SET status = 'sending', next_attempt_at = now() + make_interval(secs => ${LEASE_MS / 1000})
        WHERE id = ${id}::uuid AND status = 'pending'
        RETURNING id::text AS id, channel, kind, payload, attempts, recipient_hint AS "recipientHint"`;
      if (rows[0]) await this.process(rows[0], key, now);
    }
    const row = await this.prisma.outboundMessage.findUnique({ where: { id }, select: { status: true, lastError: true } });
    return { status: row?.status ?? 'missing', lastError: row?.lastError ?? null };
  }

  private tally(result: TickResult, outcome: 'sent' | 'retry' | 'dead'): void {
    if (outcome === 'sent') result.sent += 1;
    else if (outcome === 'retry') result.failed += 1;
    else result.dead += 1;
  }

  private async process(row: Claimed, key: Buffer, now: Date): Promise<'sent' | 'retry' | 'dead'> {
    let outcome: SendResult;
    if (!row.payload) {
      outcome = { ok: false, retryable: false, code: 'payload_missing' };
    } else {
      try {
        const meta = { kind: row.kind, recipientHint: row.recipientHint };
        outcome =
          row.channel === 'email'
            ? await this.email.send(decryptPayload<EmailMessage>(row.payload, key), meta)
            : await this.telegram.send(decryptPayload<{ text: string }>(row.payload, key), meta);
      } catch (error) {
        // Decrypt failure (key rotated) or an unexpected provider error. Only the error class is kept.
        const unreadable = error instanceof Error && /Unsupported state|unsupported payload|JSON/i.test(error.message);
        outcome = { ok: false, retryable: !unreadable, code: unreadable ? 'payload_unreadable' : 'provider_error' };
      }
    }

    if (outcome.ok) {
      await this.prisma.$executeRaw`
        UPDATE platform.outbound_messages
        SET status = 'sent', sent_at = now(), attempts = attempts + 1, payload = NULL, last_error = NULL
        WHERE id = ${row.id}::uuid AND status = 'sending'`;
      return 'sent';
    }
    const code = outcome.code.slice(0, 300);
    const decision = afterFailure(row.attempts + 1, outcome.retryable, outcome.retryAfterMs);
    if (decision.dead) {
      await this.prisma.$executeRaw`
        UPDATE platform.outbound_messages
        SET status = 'dead', attempts = attempts + 1, payload = NULL, last_error = ${code}
        WHERE id = ${row.id}::uuid AND status = 'sending'`;
      this.logger.warn(`message ${row.id} kind=${row.kind} is dead: ${code}`);
      return 'dead';
    }
    await this.prisma.$executeRaw`
      UPDATE platform.outbound_messages
      SET status = 'pending', attempts = attempts + 1, last_error = ${code}, next_attempt_at = ${new Date(now.getTime() + decision.delayMs)}
      WHERE id = ${row.id}::uuid AND status = 'sending'`;
    return 'retry';
  }

  /** Deletes delivery records older than 90 days (ADR-0023). Returns how many rows went. */
  async purgeOld(now = new Date()): Promise<number> {
    const cutoff = new Date(now.getTime() - RETENTION_DAYS * 86_400_000);
    return this.prisma.$executeRaw`DELETE FROM platform.outbound_messages WHERE created_at < ${cutoff}`;
  }
}

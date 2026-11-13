import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { AppConfig } from '../../../core/config/app-config.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { clampLimit, decodeCursor, encodeCursor } from '../../../core/pagination/keyset.js';
import { AuditContext, AuditService } from './audit.service.js';
import { OutboxService } from './outbox.service.js';
import { testEmail } from '../templates/messages.js';
import { testTelegramText } from '../templates/telegram.js';

export type MessageStatusFilter = 'pending' | 'sending' | 'sent' | 'dead' | 'all';

/** What staff see about a message. There is deliberately no payload field. */
export interface MessageView {
  id: string;
  kind: string;
  channel: string;
  recipient: string;
  status: string;
  attempts: number;
  lastError: string | null;
  createdAt: string;
  sentAt: string | null;
}

interface Row {
  id: string; kind: string; channel: string; recipient: string; status: string; attempts: number; lastError: string | null;
  created_at_iso: string; sent_at_iso: string | null;
}

const TS = `YYYY-MM-DD"T"HH24:MI:SS.US"Z"`;

/** Admin side of the outbox (ADR-0023): list, retry, test send. Every write is audited in its own transaction, without addresses. */
@Injectable()
export class MessagesAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
    private readonly config: AppConfig,
  ) {}

  async list(query: { status?: MessageStatusFilter; limit?: number; cursor?: string }): Promise<{ items: MessageView[]; nextCursor: string | null }> {
    const limit = clampLimit(query.limit, 50, 100);
    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    const conditions: Prisma.Sql[] = [];
    if (query.status && query.status !== 'all') conditions.push(Prisma.sql`status = ${query.status}`);
    if (cursor) conditions.push(Prisma.sql`(created_at, id) < (${cursor.t}::timestamptz, ${cursor.id}::uuid)`);
    const where = conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;
    // The payload column is never selected.
    const rows = await this.prisma.$queryRaw<Row[]>`
      SELECT id::text AS id, kind, channel, recipient_hint AS recipient, status, attempts, last_error AS "lastError",
             to_char(created_at AT TIME ZONE 'UTC', ${TS}) AS created_at_iso,
             to_char(sent_at AT TIME ZONE 'UTC', ${TS}) AS sent_at_iso
      FROM platform.outbound_messages
      ${where}
      ORDER BY created_at DESC, id DESC
      LIMIT ${limit + 1}`;
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map(({ created_at_iso, sent_at_iso, ...rest }) => ({ ...rest, createdAt: created_at_iso, sentAt: sent_at_iso })),
      nextCursor: rows.length > limit && last ? encodeCursor(last.created_at_iso, last.id) : null,
    };
  }

  /** Counts per status for the page's tabs. */
  async counts(): Promise<Record<'pending' | 'sending' | 'sent' | 'dead', number>> {
    const rows = await this.prisma.outboundMessage.groupBy({ by: ['status'], _count: { _all: true } });
    const out = { pending: 0, sending: 0, sent: 0, dead: 0 };
    for (const r of rows) if (r.status in out) out[r.status as keyof typeof out] = r._count._all;
    return out;
  }

  /**
   * Moves a dead message back to pending, but only if its payload still exists. The payload is cleared when a message
   * dies (ADR-0023), so in practice this answers 409; the invite flow is the way to resend.
   */
  async retry(ctx: AuditContext, id: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.outboundMessage.findUnique({ where: { id }, select: { status: true, kind: true, payload: true } });
      if (!row) throw AppError.notFound('Message not found');
      if (row.status !== 'dead') throw AppError.conflict('Only a message that failed for good can be retried');
      if (!row.payload) throw AppError.conflict("This message can't be resent: issue a new invite instead");
      await tx.outboundMessage.update({ where: { id }, data: { status: 'pending', attempts: 0, nextAttemptAt: new Date(), lastError: null } });
      await this.audit.record(tx, { ...ctx, action: 'platform.message.retried', targetType: 'outbound_message', targetId: id, after: { kind: row.kind } });
    });
    this.outbox.kick();
  }

  /**
   * Sends a test to the Frixel Gmail itself or to the staff Telegram chat, and reports the result. Audited in the
   * same transaction as the outbox row; the delivery runs after commit. Never records an address.
   */
  async sendTest(ctx: AuditContext, channel: 'email' | 'telegram'): Promise<{ status: 'sent' | 'queued' | 'failed' | 'not_configured'; error: string | null }> {
    const dedupeKey = `test:${randomUUID()}`;
    const queued = await this.prisma.$transaction(async (tx) => {
      const result =
        channel === 'email'
          ? await this.outbox.enqueueEmail(tx, { kind: 'test', dedupeKey, to: this.config.gmailSender ?? 'frixel-test@example.com', build: (c) => testEmail({ siteUrl: c.siteUrl }) })
          : await this.outbox.enqueueTelegram(tx, { kind: 'test', dedupeKey, text: () => testTelegramText() });
      if (result === 'not_configured') return false;
      await this.audit.record(tx, { ...ctx, action: 'platform.message.test_sent', targetType: 'outbound_message', after: { channel } });
      return true;
    });
    if (!queued) return { status: 'not_configured', error: null };
    const id = await this.outbox.idForKey(dedupeKey);
    if (!id) return { status: 'failed', error: 'not_enqueued' };
    const done = await this.outbox.deliverOne(id);
    if (done.status === 'sent') return { status: 'sent', error: null };
    return { status: done.status === 'dead' ? 'failed' : 'queued', error: done.lastError };
  }
}

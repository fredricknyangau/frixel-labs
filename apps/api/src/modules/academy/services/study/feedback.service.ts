import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../../generated/prisma/client.js';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';
import { decodeCursor, encodeCursor } from '../../../../core/pagination/keyset.js';
import { OutboxService, staffNewFeedbackText } from '../../../platform/index.js';

/** At most this many notes per learner per window. A pilot cohort writes a handful; this stops a loop or a script. */
export const FEEDBACK_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 } as const;

/**
 * Pilot feedback from the sidebar card. The text is stored and NEVER logged (the request logger drops bodies;
 * this service does not log either). Operators read it from the database; no learner API returns it.
 */
@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService, private readonly outbox: OutboxService) {}

  async submit(userId: string, input: { text: string; page?: string }): Promise<{ received: true }> {
    const text = input.text.trim();
    if (!text) throw AppError.validation('Write a sentence first', { text: ['required'] });
    const since = new Date(Date.now() - FEEDBACK_LIMIT.windowMs);
    const recent = await this.prisma.pilotFeedback.count({ where: { userId, createdAt: { gte: since } } });
    if (recent >= FEEDBACK_LIMIT.max) throw new AppError(429, 'rate_limited', 'Too many notes just now. Please try again later.', undefined, { 'Retry-After': '3600' });
    const page = input.page ?? '';
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.pilotFeedback.create({ data: { userId, text, page }, select: { id: true } });
      // The alert says where, never what: the feedback text stays in the database (ADR-0017, ADR-0023).
      await this.outbox.enqueueTelegram(tx, { kind: 'staff_new_feedback', dedupeKey: `staff_new_feedback:${row.id}`, text: (c) => staffNewFeedbackText({ page, adminUrl: c.adminUrl }) });
    });
    this.outbox.kick();
    return { received: true };
  }

  /**
   * The learner's OWN feedback with its triage status (ADR-0024). Newest first, keyset on (created_at, id), 20 a page.
   * Never selects staff_note, triaged_by or any staff identity: the column list below is the whole contract.
   */
  async list(userId: string, cursor?: string) {
    const after = cursor ? decodeCursor(cursor) : null;
    const rows = await this.prisma.$queryRaw<{ id: string; text: string; page: string; status: string; created_iso: string; updated_iso: string }[]>`
      SELECT id::text AS id, text, page, status,
             to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_iso,
             to_char(COALESCE(triaged_at, created_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_iso
      FROM academy.pilot_feedback
      WHERE user_id = ${userId}::uuid ${after ? Prisma.sql`AND (created_at, id) < (${after.t}::timestamptz, ${after.id}::uuid)` : Prisma.empty}
      ORDER BY created_at DESC, id DESC
      LIMIT ${FEEDBACK_PAGE + 1}`;
    const page = rows.slice(0, FEEDBACK_PAGE);
    const last = page[page.length - 1];
    return {
      items: page.map((r) => ({ id: r.id, text: r.text, page: r.page, createdAt: new Date(r.created_iso).toISOString(), status: STATUS_FOR_LEARNER[r.status] ?? 'received', updatedAt: new Date(r.updated_iso).toISOString() })),
      nextCursor: rows.length > FEEDBACK_PAGE && last ? encodeCursor(last.created_iso, last.id) : null,
    };
  }
}

export const FEEDBACK_PAGE = 20;
/** Staff statuses as the learner sees them. Anything unknown reads as "received". */
const STATUS_FOR_LEARNER: Record<string, 'received' | 'planned' | 'done' | 'not_planned'> = { new: 'received', planned: 'planned', done: 'done', wont_do: 'not_planned' };

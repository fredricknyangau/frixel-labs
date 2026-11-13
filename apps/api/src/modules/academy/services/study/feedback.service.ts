import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';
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
}

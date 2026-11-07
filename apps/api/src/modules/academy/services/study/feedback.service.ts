import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';

/** At most this many notes per learner per window. A pilot cohort writes a handful; this stops a loop or a script. */
export const FEEDBACK_LIMIT = { max: 5, windowMs: 60 * 60 * 1000 } as const;

/**
 * Pilot feedback from the sidebar card. The text is stored and NEVER logged (the request logger drops bodies;
 * this service does not log either). Operators read it from the database; no learner API returns it.
 */
@Injectable()
export class FeedbackService {
  constructor(private readonly prisma: PrismaService) {}

  async submit(userId: string, input: { text: string; page?: string }): Promise<{ received: true }> {
    const text = input.text.trim();
    if (!text) throw AppError.validation('Write a sentence first', { text: ['required'] });
    const since = new Date(Date.now() - FEEDBACK_LIMIT.windowMs);
    const recent = await this.prisma.pilotFeedback.count({ where: { userId, createdAt: { gte: since } } });
    if (recent >= FEEDBACK_LIMIT.max) throw new AppError(429, 'rate_limited', 'Too many notes just now. Please try again later.', undefined, { 'Retry-After': '3600' });
    await this.prisma.pilotFeedback.create({ data: { userId, text, page: input.page ?? '' } });
    return { received: true };
  }
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';

export interface JournalInput { sessionId?: string; learned?: string; hard?: string; next?: string }

/**
 * ADR-0017: the journal is private to the learner. EVERY query here filters on userId;
 * there is deliberately no method that reads another user's entries (staff included).
 */
@Injectable()
export class JournalService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: string, input: JournalInput) {
    if (![input.learned, input.hard, input.next].some((t) => t?.trim())) throw AppError.validation('Write at least one thing', { learned: ['write something'] });
    if (input.sessionId && !(await this.prisma.studySession.findFirst({ where: { id: input.sessionId, userId } }))) throw AppError.notFound('Session not found');
    const e = await this.prisma.journalEntry.create({ data: { userId, sessionId: input.sessionId, learned: input.learned ?? '', hard: input.hard ?? '', next: input.next ?? '' } });
    return this.view(e);
  }

  async list(userId: string, limit: number, offset: number) {
    const where = { userId, deletedAt: null };
    const [items, total] = await Promise.all([
      this.prisma.journalEntry.findMany({ where, orderBy: { createdAt: 'desc' }, take: limit, skip: offset }),
      this.prisma.journalEntry.count({ where }),
    ]);
    return { items: items.map((e) => this.view(e)), page: { limit, offset, total } };
  }

  async get(userId: string, id: string) { return this.view(await this.owned(userId, id)); }

  async update(userId: string, id: string, input: Omit<JournalInput, 'sessionId'>) {
    await this.owned(userId, id);
    const e = await this.prisma.journalEntry.update({ where: { id }, data: { learned: input.learned, hard: input.hard, next: input.next } });
    return this.view(e);
  }

  /** Soft delete by default; `permanent` removes the row for good. Both are idempotent. */
  async remove(userId: string, id: string, permanent: boolean) {
    const e = await this.prisma.journalEntry.findFirst({ where: { id, userId } });
    if (!e || (e.deletedAt && !permanent)) return { deleted: true }; // already gone: idempotent, reveals nothing
    if (permanent) await this.prisma.journalEntry.deleteMany({ where: { id, userId } });
    else await this.prisma.journalEntry.updateMany({ where: { id, userId }, data: { deletedAt: new Date() } });
    return { deleted: true };
  }

  private async owned(userId: string, id: string) {
    const e = await this.prisma.journalEntry.findFirst({ where: { id, userId, deletedAt: null } });
    if (!e) throw AppError.notFound('Entry not found');
    return e;
  }

  private view(e: { id: string; sessionId: string | null; learned: string; hard: string; next: string; createdAt: Date; updatedAt: Date }) {
    return { id: e.id, sessionId: e.sessionId, learned: e.learned, hard: e.hard, next: e.next, createdAt: e.createdAt.toISOString(), updatedAt: e.updatedAt.toISOString() };
  }
}

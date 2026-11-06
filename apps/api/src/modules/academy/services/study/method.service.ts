import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';

type Rating = 'helped' | 'somewhat' | 'not';
const isUnique = (e: unknown) => typeof e === 'object' && e !== null && (e as { code?: string }).code === 'P2002';

@Injectable()
export class MethodService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const rows = await this.prisma.studyMethod.findMany({ orderBy: { position: 'asc' } });
    return { items: rows.map((m) => ({ id: m.id, slug: m.slug, name: m.name, bestFor: m.bestFor, howTo: m.howTo })) };
  }

  /** 409 when a trial of the same method is already running (DB partial unique index is the backstop). */
  async startTrial(userId: string, methodId: string) {
    const method = await this.prisma.studyMethod.findUnique({ where: { id: methodId } });
    if (!method) throw AppError.notFound('Method not found');
    try {
      const t = await this.prisma.methodTrial.create({ data: { userId, methodId } });
      return this.trial(userId, t.id);
    } catch (e) {
      if (isUnique(e)) throw AppError.conflict('You are already trying this method');
      throw e;
    }
  }

  async current(userId: string) {
    const rows = await this.prisma.methodTrial.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 10, select: { id: true } });
    return { items: await Promise.all(rows.map((r) => this.trial(userId, r.id))) };
  }

  async feedback(userId: string, trialId: string, input: { sessionId: string; rating: Rating }) {
    const trial = await this.ownedTrial(userId, trialId);
    if (trial.status !== 'trying') throw AppError.conflict('This trial has ended');
    const session = await this.prisma.studySession.findFirst({ where: { id: input.sessionId, userId } });
    if (!session) throw AppError.notFound('Session not found');
    // one rating per session: re-rating replaces it
    await this.prisma.methodTrialFeedback.upsert({
      where: { trialId_sessionId: { trialId, sessionId: input.sessionId } },
      create: { trialId, sessionId: input.sessionId, rating: input.rating }, update: { rating: input.rating },
    });
    return this.trial(userId, trialId);
  }

  /** Keep: the method becomes the learner's default. */
  async keep(userId: string, trialId: string) {
    const trial = await this.ownedTrial(userId, trialId);
    if (trial.status === 'dropped') throw AppError.conflict('This trial was dropped');
    if (trial.status === 'trying') {
      await this.prisma.$transaction([
        this.prisma.methodTrial.update({ where: { id: trialId }, data: { status: 'kept', endedAt: new Date() } }),
        this.prisma.learnerPreference.upsert({ where: { userId }, create: { userId, defaultMethodId: trial.methodId }, update: { defaultMethodId: trial.methodId } }),
      ]);
    }
    return this.trial(userId, trialId);
  }

  async drop(userId: string, trialId: string) {
    const trial = await this.ownedTrial(userId, trialId);
    if (trial.status === 'kept') throw AppError.conflict('This trial was kept');
    if (trial.status === 'trying') await this.prisma.methodTrial.update({ where: { id: trialId }, data: { status: 'dropped', endedAt: new Date() } });
    return this.trial(userId, trialId);
  }

  private async ownedTrial(userId: string, id: string) {
    const t = await this.prisma.methodTrial.findFirst({ where: { id, userId } });
    if (!t) throw AppError.notFound('Trial not found');
    return t;
  }

  /** The trial with each rated session next to the learner's quiz scores DURING that session. */
  async trial(userId: string, id: string) {
    const t = await this.prisma.methodTrial.findFirst({ where: { id, userId }, include: { method: true, feedback: { include: { session: true }, orderBy: { createdAt: 'asc' } } } });
    if (!t) throw AppError.notFound('Trial not found');
    const sessions = [];
    for (const f of t.feedback) {
      const s = f.session;
      const attempts = s.lessonId
        ? await this.prisma.assessmentAttempt.findMany({ where: { userId, createdAt: { gte: s.startedAt ?? s.createdAt, lte: s.endedAt ?? new Date() }, assessment: { lessonVersion: { lessonId: s.lessonId } } }, orderBy: { createdAt: 'asc' }, select: { percent: true, passed: true } })
        : [];
      sessions.push({ sessionId: s.id, rating: f.rating, quiz: attempts.length ? { attempts: attempts.length, bestPercent: Math.max(...attempts.map((a) => a.percent)), passed: attempts.some((a) => a.passed) } : null });
    }
    return {
      id: t.id, status: t.status, sessionsTarget: t.sessionsTarget, sessionsRated: t.feedback.length,
      method: { id: t.method.id, slug: t.method.slug, name: t.method.name },
      createdAt: t.createdAt.toISOString(), endedAt: t.endedAt?.toISOString() ?? null, sessions,
    };
  }
}

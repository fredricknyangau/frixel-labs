import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { LearnerRepository } from '../../repositories/learner.repository.js';
import { lessonCode, needsReentry, nextStudyWindow, weekStartInZone } from '../../domain/study.js';
import { LearnerContextService } from '../learner-context.service.js';
import { PreferencesService } from './preferences.service.js';
import { ProfileService } from './profile.service.js';

@Injectable()
export class SetupService {
  constructor(private readonly prisma: PrismaService) {}
  async get(userId: string) {
    const rows = await this.prisma.setupProgress.findMany({ where: { userId }, orderBy: { doneAt: 'asc' } });
    return { done: rows.map((r) => r.stepKey) };
  }
  /** Idempotent set/unset of one step. */
  async put(userId: string, stepKey: string, done: boolean) {
    if (done) await this.prisma.setupProgress.createMany({ data: [{ userId, stepKey }], skipDuplicates: true });
    else await this.prisma.setupProgress.deleteMany({ where: { userId, stepKey } });
    return this.get(userId);
  }
}

/** "This week" + welcome-back (G5). No streaks, no shaming copy. */
@Injectable()
export class WeekService {
  constructor(private readonly prisma: PrismaService, private readonly repo: LearnerRepository, private readonly context: LearnerContextService, private readonly prefs: PreferencesService, private readonly profile: ProfileService) {}

  async week(userId: string) {
    const now = new Date();
    const [prefs, zone, windowRows] = await Promise.all([this.prefs.get(userId), this.profile.zoneFor(userId), this.profile.windowRows(userId)]);
    const weekStart = weekStartInZone(now, zone); // the learner's week, not UTC (ADR-0024)
    const [done, dueReview, lastSession, lastProgress, lastAttempt] = await Promise.all([
      this.prisma.studySession.count({ where: { userId, status: 'completed', endedAt: { gte: weekStart } } }),
      this.prisma.reviewItem.count({ where: { userId, dueAt: { lte: now } } }),
      this.prisma.studySession.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
      this.prisma.lessonProgress.findFirst({ where: { userId, lastViewedAt: { not: null } }, orderBy: { lastViewedAt: 'desc' }, select: { lastViewedAt: true, lesson: { select: { slug: true, title: true, course: { select: { slug: true } } } } } }),
      this.prisma.assessmentAttempt.findFirst({ where: { userId }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } }),
    ]);
    const times = [lastSession?.createdAt, lastProgress?.lastViewedAt, lastAttempt?.createdAt].filter((d): d is Date => !!d);
    const last = times.length ? new Date(Math.max(...times.map((d) => d.getTime()))) : null;

    let next: { courseSlug: string; lessonSlug: string; title: string; lessonId: string; code: string | null } | null = null;
    for (const e of await this.repo.listActiveEnrolments(userId)) {
      const ctx = await this.context.build(userId, e.course);
      const hit = ctx.flat.find((f) => f.lesson.id === ctx.resumeId);
      if (hit) {
        const l = hit.lesson;
        next = { courseSlug: e.course.slug, lessonSlug: l.slug, title: l.title, lessonId: l.id, code: lessonCode(hit.module.slug, hit.module.lessons.findIndex((x) => x.id === l.id)) };
        break;
      }
    }
    return {
      weekStart: weekStart.toISOString(), timeZone: zone, nextWindow: nextStudyWindow(now, zone, windowRows),
      sessionsDone: done, sessionTarget: prefs.weeklySessionTarget, reviewDue: dueReview, next, // sessionTarget is null for "No target": show the count only
      welcomeBack: needsReentry(last, now)
        ? {
            lastLesson: lastProgress ? { courseSlug: lastProgress.lesson.course.slug, lessonSlug: lastProgress.lesson.slug, title: lastProgress.lesson.title } : null,
            reviewDue: dueReview,
            suggestedSession: next ? { minutes: 25, lesson: next } : { minutes: 25, lesson: null },
          }
        : null,
    };
  }
}

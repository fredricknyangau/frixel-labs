import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { lessonCode, localWeekday, minutesByLocalWeekday, weekStartInZone } from '../../domain/study.js';
import { ProfileService } from './profile.service.js';

type Result = { correct?: boolean };
const tally = (results: unknown) => {
  const rows = Array.isArray(results) ? (results as Result[]) : [];
  return { right: rows.filter((r) => r.correct === true).length, total: rows.length };
};

/**
 * The numbers behind the dashboard (Dashboard board), computed from the learner's own rows only (ADR-0017).
 * Nothing here is a sample: a learner with no activity gets zeros, empty lists and nulls.
 * "First try" means the first attempt on a quiz; later attempts never change it.
 */
@Injectable()
export class OverviewService {
  constructor(private readonly prisma: PrismaService, private readonly profile: ProfileService) {}

  async overview(userId: string) {
    const now = new Date();
    const zone = await this.profile.zoneFor(userId); // "this week" is the learner's week (ADR-0024)
    const weekStart = weekStartInZone(now, zone);
    const [blocks, attempts, lessonsDone, journalRows, sessions, sessionsCompleted] = await Promise.all([
      this.prisma.focusBlock.findMany({ where: { userId, kind: 'focus', completedAt: { gte: weekStart } }, select: { startedAt: true, completedAt: true, pausedTotalMs: true } }),
      this.prisma.assessmentAttempt.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, take: 1000, select: { assessmentId: true, results: true, createdAt: true, assessment: { select: { lessonVersion: { select: { lessonId: true } } } } } }),
      this.prisma.lessonProgress.count({ where: { userId, status: 'completed' } }),
      this.prisma.journalEntry.findMany({ where: { userId, deletedAt: null }, orderBy: { createdAt: 'desc' }, take: 3 }),
      this.prisma.studySession.findMany({ where: { userId, status: 'completed', methodId: { not: null } }, orderBy: { createdAt: 'desc' }, take: 60, include: { method: true } }),
      this.prisma.studySession.count({ where: { userId, status: 'completed' } }),
    ]);

    const minutes = minutesByLocalWeekday(blocks.map((b) => ({ startedAt: b.startedAt, completedAt: b.completedAt!, pausedTotalMs: Number(b.pausedTotalMs) })), now, zone);
    const todayIndex = localWeekday(now, zone);

    const firstByAssessment = new Map<string, (typeof attempts)[number]>();
    for (const a of attempts) if (!firstByAssessment.has(a.assessmentId)) firstByAssessment.set(a.assessmentId, a);
    const firstTry = [...firstByAssessment.values()].reduce((acc, a) => { const t = tally(a.results); return { right: acc.right + t.right, total: acc.total + t.total }; }, { right: 0, total: 0 });

    // Method trial: per method, first-try answers on the lesson's quiz during each completed session.
    const byMethod = new Map<string, { slug: string; name: string; right: number; total: number; sessions: number }>();
    for (const s of sessions) {
      const m = s.method!;
      const row = byMethod.get(m.slug) ?? { slug: m.slug, name: m.name, right: 0, total: 0, sessions: 0 };
      row.sessions += 1;
      if (s.lessonId) {
        const from = s.startedAt ?? s.createdAt; const to = s.endedAt ?? now;
        const seen = new Set<string>();
        for (const a of attempts) {
          if (a.assessment.lessonVersion.lessonId !== s.lessonId || a.createdAt < from || a.createdAt > to || seen.has(a.assessmentId)) continue;
          seen.add(a.assessmentId);
          const t = tally(a.results); row.right += t.right; row.total += t.total;
        }
      }
      byMethod.set(m.slug, row);
    }

    // Journal: the last three entries, each with the lesson it was written about (if any).
    const sessionIds = journalRows.map((j) => j.sessionId).filter((x): x is string => !!x);
    const sess = sessionIds.length ? await this.prisma.studySession.findMany({ where: { id: { in: sessionIds } }, select: { id: true, lessonId: true } }) : [];
    const lessonIds = sess.map((s) => s.lessonId).filter((x): x is string => !!x);
    const lessons = lessonIds.length ? await this.prisma.lesson.findMany({ where: { id: { in: lessonIds } }, select: { id: true, title: true, position: true, courseId: true, module: { select: { id: true, slug: true } } } }) : [];
    const codeOf = async (l: (typeof lessons)[number]) => {
      const before = await this.prisma.lesson.count({ where: { moduleId: l.module.id, position: { lt: l.position } } });
      return lessonCode(l.module.slug, before);
    };
    const journal = [];
    for (const j of journalRows) {
      const lessonId = sess.find((s) => s.id === j.sessionId)?.lessonId;
      const lesson = lessons.find((l) => l.id === lessonId);
      journal.push({ id: j.id, createdAt: j.createdAt.toISOString(), lesson: lesson ? { title: lesson.title, code: await codeOf(lesson) } : null, text: (j.learned || j.hard || j.next).trim() });
    }
    const lastFuzzy = journalRows.find((j) => j.hard.trim())?.hard.trim() ?? null;
    const last = await this.prisma.studySession.findFirst({ where: { userId, status: 'completed' }, orderBy: { endedAt: 'desc' }, include: { method: true } });

    return {
      today: now.toISOString(),
      focus: { minutes, total: minutes.reduce((a, b) => a + b, 0), todayIndex, daysStudied: minutes.filter((m) => m > 0).length },
      firstTry, lessonsDone, sessionsCompleted, journal,
      lastFuzzyLine: lastFuzzy, lastMethod: last?.method?.name ?? null,
      methods: [...byMethod.values()].sort((a, b) => b.sessions - a.sessions),
    };
  }
}

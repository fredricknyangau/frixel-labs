import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { figure, median, type Figure } from '../domain/study.js';

const WEEK_MS = 7 * 86_400_000;

/**
 * Public outcomes (G10, ADR-0017 §4): AGGREGATES ONLY, computed from real rows.
 * Every figure carries the number of learners behind it; fewer than 10 => "not enough data yet".
 */
@Injectable()
export class OutcomesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Staff preview (ADR-0022 slice C): EXACTLY what the public endpoint returns, plus how many figures the
   * 10-learner rule is hiding and `as_of`. It never computes anything the public cannot already see.
   */
  async preview() {
    const data = await this.get();
    const suppressed = Object.values(data.figures).filter((f) => f.status === 'not_enough_data').length;
    return { ...data, suppressed, as_of: data.asOf };
  }

  async get() {
    const now = new Date();
    const [progress, attempts, submissions, projects, defenses, trials] = await Promise.all([
      this.prisma.lessonProgress.findMany({ select: { userId: true, status: true } }),
      this.prisma.assessmentAttempt.findMany({ select: { userId: true, assessmentId: true, percent: true, createdAt: true }, orderBy: { createdAt: 'asc' } }),
      this.prisma.milestoneSubmission.findMany({ select: { milestone: { select: { project: { select: { userId: true } } } } } }),
      this.prisma.learnerProject.findMany({ select: { userId: true, milestones: { select: { status: true } } } }),
      this.prisma.capstoneDefense.findMany({ select: { outcome: true, project: { select: { userId: true } } } }),
      this.prisma.methodTrial.findMany({ where: { status: { in: ['kept', 'dropped'] } }, select: { userId: true, status: true } }),
    ]);
    const users = (xs: { userId: string }[]) => new Set(xs.map((x) => x.userId)).size;

    // First attempt vs a later attempt made at least a week after the first, per learner and assessment.
    const firstScores: number[] = []; const delayedScores: number[] = []; const firstUsers = new Set<string>(); const delayedUsers = new Set<string>();
    const byKey = new Map<string, typeof attempts>();
    for (const a of attempts) byKey.set(`${a.userId}|${a.assessmentId}`, [...(byKey.get(`${a.userId}|${a.assessmentId}`) ?? []), a]);
    for (const list of byKey.values()) {
      const first = list[0]!;
      firstScores.push(first.percent); firstUsers.add(first.userId);
      const later = list.filter((a) => a.createdAt.getTime() - first.createdAt.getTime() >= WEEK_MS);
      if (later.length > 0) { delayedScores.push(later[later.length - 1]!.percent); delayedUsers.add(first.userId); }
    }

    const completedLessons = progress.filter((p) => p.status === 'completed');
    const submitters = new Set(submissions.map((s) => s.milestone.project.userId));
    const accepted = projects.filter((p) => p.milestones.length > 0 && p.milestones.every((m) => m.status === 'accepted'));
    const passed = defenses.filter((d) => d.outcome === 'passed');
    const kept = trials.filter((t) => t.status === 'kept').length;

    return {
      asOf: now.toISOString(),
      minimumLearnersPerFigure: 10,
      figures: {
        learnersStarted: figure(users(progress), users(progress)),
        lessonsCompleted: figure(completedLessons.length, users(completedLessons)),
        medianFirstAttemptScore: figure(median(firstScores), firstUsers.size),
        medianDelayedScore: figure(median(delayedScores), delayedUsers.size),
        capstonesSubmitted: figure(submitters.size, submitters.size),
        capstonesAccepted: figure(accepted.length, users(accepted)),
        defensesPassed: figure(passed.length, new Set(passed.map((d) => d.project.userId)).size),
        methodKeepRate: figure(trials.length ? Math.round((kept * 100) / trials.length) : null, users(trials)),
      } satisfies Record<string, Figure<number>>,
      notes: [
        'These are totals and medians across learners in the pilot. They are not predictions, and they say nothing about jobs.',
        'The delayed score uses a later attempt made at least 7 days after the first attempt on the same quiz. Only learners who chose to retake are included, so it is not a random sample.',
        'Completion and engagement are not shown as learning.',
      ],
    };
  }
}

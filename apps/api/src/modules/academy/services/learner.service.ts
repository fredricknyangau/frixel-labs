import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { isCompletable, unmetPrerequisites } from '../domain/progress-rules.js';
import { LearnerRepository } from '../repositories/learner.repository.js';
import { asStrings, LearnerContextService, type CourseContext } from './learner-context.service.js';

export type ProgressAction = 'viewed' | 'understood';

@Injectable()
export class LearnerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly repo: LearnerRepository,
    private readonly context: LearnerContextService,
  ) {}

  async dashboard(userId: string) {
    const enrolments = await this.repo.listActiveEnrolments(userId);
    const courses = [];
    for (const e of enrolments) {
      const ctx = await this.context.build(userId, e.course);
      const resume = ctx.flat.find((f) => f.lesson.id === ctx.resumeId)?.lesson;
      const lastViewed = Math.max(0, ...[...ctx.progress.values()].map((p) => p.lastViewedAt?.getTime() ?? 0));
      courses.push({
        slug: e.course.slug,
        title: e.course.versions[0]?.title ?? e.course.slug,
        summary: e.course.versions[0]?.summary ?? '',
        statusLabel: e.course.statusLabel,
        reviewStatus: e.course.reviewStatus,
        progress: { completed: ctx.completed, total: ctx.total },
        state: ctx.courseLocked ? 'locked' : ctx.completed === ctx.total && ctx.total > 0 ? 'completed' : ctx.completed > 0 || lastViewed > 0 ? 'in_progress' : 'not_started',
        resume: resume ? { lessonSlug: resume.slug, title: resume.title } : null,
        lastActivityAt: lastViewed ? new Date(lastViewed).toISOString() : null,
      });
    }
    const continueCard = [...courses].filter((c) => c.resume).sort((a, b) => (b.lastActivityAt ?? '').localeCompare(a.lastActivityAt ?? ''))[0];
    return { courses, continue: continueCard ? { courseSlug: continueCard.slug, courseTitle: continueCard.title, ...continueCard.resume! } : null };
  }

  async outline(userId: string, courseSlug: string) {
    const course = await this.context.requireCourse(userId, courseSlug);
    const ctx = await this.context.build(userId, course);
    const v = course.versions[0];
    const titleOf = new Map(ctx.flat.map((f) => [f.lesson.id, f.lesson.title]));
    const slugOf = new Map(ctx.flat.map((f) => [f.lesson.id, f.lesson.slug]));
    const resume = ctx.flat.find((f) => f.lesson.id === ctx.resumeId)?.lesson;

    // Roadmap of the learning path(s) this course belongs to (docs 01 §3).
    const paths = await this.repo.pathsContaining(course.id);
    const roadmap = [];
    for (const p of paths) {
      const nodes = [];
      for (const pc of p.courses) {
        const enrolled = pc.courseId === course.id || (await this.repo.findAccessibleCourse(userId, pc.course.slug)) !== null;
        let state: string = 'locked';
        if (enrolled) {
          const other = pc.courseId === course.id ? ctx : await this.context.build(userId, pc.course);
          state = other.courseLocked ? 'locked' : other.total > 0 && other.completed === other.total ? 'completed' : other.completed > 0 || [...other.progress.values()].some((x) => x.status === 'in_progress') ? 'in_progress' : 'not_started';
        }
        nodes.push({
          slug: pc.course.slug,
          title: pc.course.versions[0]?.title ?? pc.course.slug,
          outcomes: asStrings(pc.course.versions[0]?.outcomes),
          estimateMinutes: pc.course.versions[0]?.estimateMinutes ?? 0,
          optional: pc.optional,
          enrolled,
          current: pc.courseId === course.id,
          state: pc.optional && state === 'not_started' ? 'optional' : state,
        });
      }
      const capstone = await this.prisma.capstoneDefinition.findFirst({ where: { pathId: p.id }, select: { slug: true, title: true } });
      roadmap.push({ slug: p.slug, title: p.title, statusLabel: p.statusLabel, capstone, nodes });
    }

    return {
      course: {
        slug: course.slug, title: v?.title ?? course.slug, summary: v?.summary ?? '', outcomes: asStrings(v?.outcomes),
        estimateMinutes: v?.estimateMinutes ?? 0, statusLabel: course.statusLabel, reviewStatus: course.reviewStatus,
        locked: ctx.courseLocked, unmetCourses: ctx.unmetCourses,
      },
      progress: { completed: ctx.completed, total: ctx.total },
      resume: resume ? { lessonSlug: resume.slug, title: resume.title } : null,
      roadmap,
      modules: ctx.modules.map((m) => ({
        slug: m.slug, title: m.title, summary: m.summary,
        lessons: m.lessons.map((l) => ({
          slug: l.slug, title: l.title, estimatedMinutes: l.estimatedMinutes,
          outcomes: asStrings(l.versions[0]?.outcomes),
          hasAssessment: !!l.versions[0]?.assessment,
          state: ctx.states.get(l.id) ?? 'locked',
          requires: (ctx.outline.find((o) => o.id === l.id)?.requires ?? []).map((id) => ({ slug: slugOf.get(id)!, title: titleOf.get(id)! })),
        })),
      })),
    };
  }

  /** Lesson body: only for enrolled learners, and only when its prerequisites are met. */
  async lesson(userId: string, courseSlug: string, lessonSlug: string) {
    const course = await this.context.requireCourse(userId, courseSlug);
    const ctx = await this.context.build(userId, course);
    const entry = ctx.flat.find((f) => f.lesson.slug === lessonSlug);
    if (!entry) throw AppError.notFound('Lesson not found');
    this.assertOpen(ctx, entry.lesson.id);

    const full = await this.repo.findLesson(course.id, lessonSlug);
    const version = full?.versions[0];
    if (!full || !version) throw AppError.notFound('Lesson not found');
    const idx = ctx.flat.findIndex((f) => f.lesson.id === entry.lesson.id);
    const nav = (i: number) => {
      const f = ctx.flat[i];
      return f ? { slug: f.lesson.slug, title: f.lesson.title, state: ctx.states.get(f.lesson.id) ?? 'locked' } : null;
    };
    const row = ctx.progress.get(entry.lesson.id);
    return {
      course: { slug: course.slug, title: course.versions[0]?.title ?? course.slug },
      module: { title: full.module.title },
      lesson: {
        slug: full.slug, title: version.title, estimatedMinutes: full.estimatedMinutes, version: version.version, lessonVersionId: version.id,
        outcomes: asStrings(version.outcomes), prerequisites: asStrings(version.prerequisiteText),
        // Safe to render as HTML: produced at publish time with markdown-it html:false (ADR-0013).
        bodyHtml: version.bodyHtml, summaryHtml: version.summaryHtml, nextStepHtml: version.nextStepHtml,
        toc: version.toc, reviewStatus: version.reviewStatus,
      },
      assessment: version.assessment ? { questionCount: version.assessment._count.questions, passMarkPercent: version.assessment.passMarkPercent, attemptsAllowed: version.assessment.attemptsAllowed } : null,
      progress: { status: row?.status ?? 'not_started' },
      previous: nav(idx - 1),
      next: nav(idx + 1),
    };
  }

  /** Record "viewed" / "understood". Server decides every transition; the client only reports intent. */
  async recordProgress(userId: string, courseSlug: string, lessonSlug: string, action: ProgressAction) {
    const course = await this.context.requireCourse(userId, courseSlug);
    const ctx = await this.context.build(userId, course);
    const entry = ctx.flat.find((f) => f.lesson.slug === lessonSlug);
    if (!entry) throw AppError.notFound('Lesson not found');
    this.assertOpen(ctx, entry.lesson.id);
    const lessonId = entry.lesson.id;
    const version = (await this.repo.findLesson(course.id, lessonSlug))?.versions[0];
    if (!version) throw AppError.notFound('Lesson not found');

    return this.prisma.$transaction(async (tx) => {
      await this.repo.ensureProgress(userId, lessonId, tx);
      await this.repo.lockProgress(userId, lessonId, tx); // serialise concurrent requests for this learner+lesson
      let row = await this.repo.getProgress(userId, lessonId, tx);
      const now = new Date();

      if (action === 'viewed') {
        if (!row.firstViewedAt) await this.repo.addEvent(userId, lessonId, version.id, 'viewed', tx);
        row = await this.repo.updateProgress(row.id, {
          firstViewedAt: row.firstViewedAt ?? now,
          lastViewedAt: now,
          // never move a completed lesson backwards
          status: row.status === 'completed' ? 'completed' : 'in_progress',
        }, tx);
      } else {
        if (!row.firstViewedAt) throw AppError.conflict('Open and read the lesson before marking it understood');
        if (!row.understoodAt) await this.repo.addEvent(userId, lessonId, version.id, 'understood', tx);
        row = await this.repo.updateProgress(row.id, { understoodAt: row.understoodAt ?? now }, tx);
      }
      row = await this.maybeComplete(userId, lessonId, version.id, version.assessment?.id ?? null, row, tx);
      return this.progressView(row, !!version.assessment);
    });
  }

  /**
   * Shared with the assessment flow: promote to `completed` when the rule is
   * satisfied. Runs inside the caller's transaction, after lockProgress().
   */
  async maybeComplete(
    userId: string, lessonId: string, lessonVersionId: string, assessmentId: string | null,
    row: Awaited<ReturnType<LearnerRepository['getProgress']>>,
    tx: Parameters<LearnerRepository['getProgress']>[2],
  ) {
    if (row.status === 'completed') return row;
    const passed = assessmentId ? await this.repo.hasPassedAttempt(userId, assessmentId, tx) : false;
    const ok = isCompletable({ viewed: !!row.firstViewedAt, understood: !!row.understoodAt, hasAssessment: !!assessmentId, assessmentPassed: passed });
    if (!ok) return row;
    await this.repo.addEvent(userId, lessonId, lessonVersionId, 'completed', tx);
    return this.repo.updateProgress(row.id, { status: 'completed', firstCompletedAt: new Date(), completedVersionId: lessonVersionId }, tx);
  }

  progressView(row: { status: string; firstViewedAt: Date | null; understoodAt: Date | null; firstCompletedAt: Date | null }, hasAssessment: boolean) {
    return { status: row.status, viewed: !!row.firstViewedAt, understood: !!row.understoodAt, completed: row.status === 'completed', hasAssessment };
  }

  /** Throws 409 `prerequisite_not_met` (with the missing lessons) when the lesson is locked. */
  assertOpen(ctx: CourseContext, lessonId: string): void {
    if (ctx.states.get(lessonId) !== 'locked') return;
    if (ctx.courseLocked) throw AppError.prerequisiteNotMet({ courses: ctx.unmetCourses });
    const lesson = ctx.outline.find((o) => o.id === lessonId)!;
    const missing = unmetPrerequisites(lesson, ctx.progress).map((id) => {
      const f = ctx.flat.find((x) => x.lesson.id === id)!;
      return { slug: f.lesson.slug, title: f.lesson.title };
    });
    throw AppError.prerequisiteNotMet({ lessons: missing });
  }
}

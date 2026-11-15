import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { STAGES } from '../domain/capstone.js';
import { isCompletable, unmetPrerequisites } from '../domain/progress-rules.js';
import { lessonCode } from '../domain/study.js';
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
    const contexts = new Map<string, Awaited<ReturnType<LearnerContextService['build']>>>();
    for (const e of enrolments) {
      const ctx = await this.context.build(userId, e.course);
      contexts.set(e.course.slug, ctx);
      const resume = ctx.flat.find((f) => f.lesson.id === ctx.resumeId)?.lesson;
      const lastViewed = Math.max(0, ...[...ctx.progress.values()].map((p) => p.lastViewedAt?.getTime() ?? 0));
      courses.push({
        slug: e.course.slug,
        courseId: e.course.id,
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

    // Q3 "what to do this session": the next lesson's outcomes and estimate.
    let next = null;
    if (continueCard) {
      const ctx = contexts.get(continueCard.slug)!;
      const f = ctx.flat.find((x) => x.lesson.id === ctx.resumeId);
      if (f) next = { courseSlug: continueCard.slug, lessonSlug: f.lesson.slug, title: f.lesson.title, moduleTitle: f.module.title, estimatedMinutes: f.lesson.estimatedMinutes, outcomes: asStrings(f.lesson.versions[0]?.outcomes), hasAssessment: !!f.lesson.versions[0]?.assessment, inProgress: ctx.states.get(f.lesson.id) === 'in_progress' };
    }

    // Q4/Q5: assessment EVIDENCE is separate from progress (docs 01 §5). Derived from stored attempts only.
    const lessonInfo = new Map<string, { courseSlug: string; lessonSlug: string; title: string }>();
    for (const [courseSlug, ctx] of contexts) for (const f of ctx.flat) lessonInfo.set(f.lesson.id, { courseSlug, lessonSlug: f.lesson.slug, title: f.lesson.title });
    const byLesson = new Map<string, Awaited<ReturnType<LearnerRepository['attemptsWithLesson']>>>();
    for (const a of await this.repo.attemptsWithLesson(userId)) {
      const id = a.assessment.lessonVersion.lessonId;
      if (lessonInfo.has(id)) byLesson.set(id, [...(byLesson.get(id) ?? []), a]);
    }
    const evidence = [];
    const revisit = [];
    for (const [lessonId, list] of byLesson) {
      const info = lessonInfo.get(lessonId)!;
      const first = list[0]!;
      const latest = list[list.length - 1]!;
      evidence.push({ ...info, attempts: list.length, first: { percent: first.percent, passed: first.passed, at: first.createdAt.toISOString() }, latest: { percent: latest.percent, passed: latest.passed, at: latest.createdAt.toISOString() } });
      const missed = (first.results as { correct: boolean; sectionRef: string }[]).filter((r) => !r.correct);
      if (!latest.passed) revisit.push({ ...info, reason: 'latest_not_passed', sectionRef: missed[0]?.sectionRef ?? null, missed: missed.length });
      else if (missed.length > 0) revisit.push({ ...info, reason: 'missed_first_attempt', sectionRef: missed[0]!.sectionRef, missed: missed.length });
    }

    // Q1 "what am I becoming capable of": the active path's outcome and progress through it.
    let path = null;
    let capstone = null;
    const activeCourse = continueCard ? courses.find((c) => c.slug === continueCard.slug)! : courses[0];
    if (activeCourse) {
      const p = (await this.repo.pathsContaining(activeCourse.courseId))[0];
      if (p) {
        const rows = [];
        for (const pc of p.courses) {
          const mine = courses.find((c) => c.courseId === pc.courseId);
          rows.push({ slug: pc.course.slug, title: pc.course.versions[0]?.title ?? pc.course.slug, optional: pc.optional, enrolled: !!mine, completed: mine?.progress.completed ?? 0, total: mine?.progress.total ?? (await this.repo.lessonCount(pc.courseId)) });
        }
        path = { slug: p.slug, title: p.title, outcome: p.outcome, statusLabel: p.statusLabel, courses: rows, completed: rows.reduce((n, r) => n + r.completed, 0), total: rows.reduce((n, r) => n + r.total, 0) };
        const def = await this.repo.capstoneForPath(p.id);
        if (def) {
          const project = await this.repo.projectWithMilestones(userId, def.id);
          const current = project?.milestones.find((m) => m.status !== 'accepted');
          capstone = {
            slug: def.slug, title: def.title, started: !!project,
            accepted: project?.milestones.filter((m) => m.status === 'accepted').length ?? 0, total: STAGES.length,
            current: current ? { stage: current.stage, key: current.stageKey, title: STAGES[current.stage - 1]!.title, status: current.status } : null,
          };
        }
      }
    }

    return {
      courses: courses.map(({ courseId: _id, ...c }) => c),
      continue: continueCard ? { courseSlug: continueCard.slug, courseTitle: continueCard.title, ...continueCard.resume! } : null,
      next, path, evidence, revisit, capstone,
    };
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
      const def = await this.repo.capstoneForPath(p.id);
      let capstone = null;
      if (def) {
        const project = await this.repo.projectWithMilestones(userId, def.id);
        const status = new Map(project?.milestones.map((m) => [m.stage, m.status]));
        capstone = {
          slug: def.slug, title: def.title, started: !!project,
          milestones: STAGES.map((st) => ({
            stage: st.stage, key: st.key, title: st.title, status: status.get(st.stage) ?? null,
            lessons: ctx.flat.filter((f) => asStrings(f.lesson.versions[0]?.projectMilestones).includes(st.key)).map((f) => ({ slug: f.lesson.slug, title: f.lesson.title })),
          })),
        };
      }
      roadmap.push({ slug: p.slug, title: p.title, statusLabel: p.statusLabel, outcome: p.outcome, capstone, nodes });
    }

    return {
      course: {
        slug: course.slug, title: v?.title ?? course.slug, summary: v?.summary ?? '', outcomes: asStrings(v?.outcomes),
        estimateMinutes: v?.estimateMinutes ?? 0, statusLabel: course.statusLabel, reviewStatus: course.reviewStatus,
        locked: ctx.courseLocked, unmetCourses: ctx.unmetCourses,
      },
      progress: { completed: ctx.completed, total: ctx.total },
      resume: resume ? {
        lessonSlug: resume.slug, title: resume.title,
        // "Why is this recommended next?" (docs 01 §3)
        reason: ctx.states.get(resume.id) === 'in_progress'
          ? 'You started this lesson and have not completed it yet.'
          : ctx.completed === 0 ? 'It is the first lesson of the course.' : 'It is the first open lesson you have not started, in course order.',
      } : null,
      roadmap,
      modules: ctx.modules.map((m) => ({
        slug: m.slug, title: m.title, summary: m.summary,
        lessons: m.lessons.map((l) => ({
          slug: l.slug, title: l.title, estimatedMinutes: l.estimatedMinutes,
          outcomes: asStrings(l.versions[0]?.outcomes),
          hasAssessment: !!l.versions[0]?.assessment,
          milestones: asStrings(l.versions[0]?.projectMilestones).map((k) => STAGES.find((x) => x.key === k)).filter((x) => !!x).map((x) => ({ key: x.key, stage: x.stage, title: x.title })),
          state: ctx.states.get(l.id) ?? 'locked',
          requires: [...(ctx.outline.find((o) => o.id === l.id)?.requires ?? []), ...(ctx.pathBlocks.has(l.id) ? [ctx.pathBlocks.get(l.id)!] : [])].filter((id, i, all) => all.indexOf(id) === i).map((id) => ({ slug: slugOf.get(id)!, title: titleOf.get(id)! })),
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
    const paths = await this.repo.pathsContaining(course.id);
    const def = paths[0] ? await this.repo.capstoneForPath(paths[0].id) : null;
    const milestoneKeys = asStrings(version.projectMilestones);
    // The stored HTML links to `__capstone__`; fill in the real slug (kebab-case) or drop the link when there is no capstone.
    const bodyHtml = def
      ? version.bodyHtml.replaceAll('__capstone__', def.slug)
      : version.bodyHtml.replace(/<a class="project-link"[^>]*>(.*?)<\/a>/g, '$1');
    const guide = version.setupGuideSlug ? await this.repo.guideTitle(version.setupGuideSlug) : null;
    return {
      course: { slug: course.slug, title: course.versions[0]?.title ?? course.slug },
      module: { title: full.module.title },
      lesson: {
        id: entry.lesson.id, code: lessonCode(entry.module.slug, entry.module.lessons.findIndex((x) => x.id === entry.lesson.id)),
        slug: full.slug, title: version.title, estimatedMinutes: full.estimatedMinutes, version: version.version, lessonVersionId: version.id,
        outcomes: asStrings(version.outcomes), prerequisites: asStrings(version.prerequisiteText),
        // Safe to render as HTML: produced at publish time with markdown-it html:false (ADR-0013).
        bodyHtml, summaryHtml: version.summaryHtml, nextStepHtml: version.nextStepHtml,
        toc: version.toc, reviewStatus: version.reviewStatus,
        position: { index: idx + 1, total: ctx.flat.length },
        setupGuide: version.setupGuideSlug && guide ? { slug: version.setupGuideSlug, title: guide.title } : null,
        milestones: def ? milestoneKeys.map((k) => STAGES.find((x) => x.key === k)).filter((x) => !!x).map((x) => ({ key: x.key, stage: x.stage, title: x.title, href: `/learn/capstone/${def.slug}#stage-${x.stage}` })) : [],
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

  /**
   * The session log (POST /me/sessions/:id/complete) calls this for a session with a lesson: studying it counts as "viewed",
   * the Reflect step's "I could explain this to someone" box counts as "understood", and the SAME completion rule as the lesson
   * endpoints (maybeComplete) then runs: viewed + understood + quiz passed if there is one. A failed or missing quiz leaves the
   * lesson open. Runs inside the session's transaction, AFTER the session lock is taken (lock order everywhere: session, then
   * progress; no path takes them the other way round).
   * Idempotent: viewed and understood are each set once, so a retried log changes nothing, and an unchecked box never clears a
   * lesson that was already understood. Never moves a completed lesson backwards.
   * A locked lesson is skipped (the API does not hand out lesson content for it, so it cannot count as viewed).
   */
  async recordFromSession(userId: string, lessonId: string, evidence: { understood: boolean }, tx: Parameters<LearnerRepository['getProgress']>[2]) {
    const version = await tx.lessonVersion.findFirst({ where: { lessonId }, orderBy: { version: 'desc' }, select: { id: true, assessment: { select: { id: true } } } });
    if (!version) return;
    await this.repo.ensureProgress(userId, lessonId, tx);
    await this.repo.lockProgress(userId, lessonId, tx);
    let row = await this.repo.getProgress(userId, lessonId, tx);
    const now = new Date();
    if (!row.firstViewedAt) {
      await this.repo.addEvent(userId, lessonId, version.id, 'viewed', tx);
      row = await this.repo.updateProgress(row.id, { firstViewedAt: now, lastViewedAt: now, status: row.status === 'completed' ? 'completed' : 'in_progress' }, tx);
    }
    if (evidence.understood && !row.understoodAt) {
      await this.repo.addEvent(userId, lessonId, version.id, 'understood', tx);
      row = await this.repo.updateProgress(row.id, { understoodAt: now }, tx);
    }
    await this.maybeComplete(userId, lessonId, version.id, version.assessment?.id ?? null, row, tx);
  }

  /** Whether the lesson is open to this learner (not locked by prerequisites or path order). */
  async isLessonOpen(userId: string, lessonId: string): Promise<boolean> {
    const lesson = await this.prisma.lesson.findFirst({ where: { id: lessonId, course: { enrolments: { some: { userId, revokedAt: null } } } }, select: { course: { select: { id: true } } } });
    if (!lesson) return false;
    const course = await this.prisma.course.findUniqueOrThrow({ where: { id: lesson.course.id } });
    const ctx = await this.context.build(userId, course);
    return ctx.states.get(lessonId) !== 'locked';
  }

  progressView(row: { status: string; firstViewedAt: Date | null; understoodAt: Date | null; firstCompletedAt: Date | null }, hasAssessment: boolean) {
    return { status: row.status, viewed: !!row.firstViewedAt, understood: !!row.understoodAt, completed: row.status === 'completed', hasAssessment };
  }

  /**
   * Throws when the lesson is locked. In a learning path every lock (authored prerequisites or path order) is
   * 403 `lesson_locked` with the lesson to finish first (slice E7). A course outside a path keeps 409 `prerequisite_not_met`,
   * and so does a course whose required COURSES are unmet.
   */
  assertOpen(ctx: CourseContext, lessonId: string): void {
    if (ctx.states.get(lessonId) !== 'locked') return;
    if (ctx.courseLocked) throw AppError.prerequisiteNotMet({ courses: ctx.unmetCourses });
    const lesson = ctx.outline.find((o) => o.id === lessonId)!;
    const titled = (id: string) => { const f = ctx.flat.find((x) => x.lesson.id === id)!; return { slug: f.lesson.slug, title: f.lesson.title }; };
    const missing = unmetPrerequisites(lesson, ctx.progress).map(titled);
    if (!ctx.inPath) throw AppError.prerequisiteNotMet({ lessons: missing });
    const blocker = ctx.pathBlocks.get(lessonId);
    const lessons = [...missing, ...(blocker && !missing.some((m) => m.slug === titled(blocker).slug) ? [titled(blocker)] : [])];
    throw AppError.lessonLocked({ lesson: lessons[0] ?? null, lessons });
  }

  /** Setup guide (docs 05): only for learners enrolled in a course whose lesson links to it. */
  async guide(userId: string, slug: string) {
    const g = await this.repo.findGuideFor(userId, slug);
    if (!g) throw AppError.notFound('Guide not found');
    return {
      slug, title: g.title, summary: g.summary, owner: g.ownerName, reviewer: g.reviewerName, reviewStatus: g.reviewStatus,
      lastVerified: g.lastVerified, testedVersions: g.testedVersions, platforms: g.platforms, bodyHtml: g.bodyHtml, toc: g.toc,
    };
  }
}

import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';

const latest = { orderBy: { version: 'desc' as const }, take: 1 };

/** Learner-facing reads and writes. All methods that must join a transaction take `db`. */
export type EnrolmentSource = 'cli_grant' | 'self_enrol' | 'admin_grant' | 'invite_grant';

@Injectable()
export class LearnerRepository {
  constructor(private readonly prisma: PrismaService) {}

  // ----- access -----------------------------------------------------------
  /** The course, only if the user has an ACTIVE enrolment. Anything else => null (callers answer 404). */
  findAccessibleCourse(userId: string, courseSlug: string, db: DbClient = this.prisma) {
    return db.course.findFirst({
      where: { slug: courseSlug, enrolments: { some: { userId, revokedAt: null } } },
      include: { versions: latest },
    });
  }

  listActiveEnrolments(userId: string, db: DbClient = this.prisma) {
    return db.enrolment.findMany({
      where: { userId, revokedAt: null },
      orderBy: { createdAt: 'asc' },
      include: { course: { include: { versions: latest } } },
    });
  }

  /** `source` says HOW access was given (CHECK: cli_grant | self_enrol | admin_grant | invite_grant). */
  grant(courseId: string, userId: string, grantedBy: string, db: DbClient = this.prisma, source: EnrolmentSource = 'cli_grant') {
    // Upsert: re-granting after a revoke reactivates the SAME enrolment (history kept); the source then records the latest grant.
    return db.enrolment.upsert({
      where: { userId_courseId: { userId, courseId } },
      create: { userId, courseId, source, grantedBy },
      update: { revokedAt: null, grantedBy, source },
    });
  }

  revoke(courseId: string, userId: string, now: Date, db: DbClient = this.prisma) {
    return db.enrolment.updateMany({ where: { userId, courseId, revokedAt: null }, data: { revokedAt: now } });
  }

  findCourseBySlug(slug: string, db: DbClient = this.prisma) {
    return db.course.findUnique({ where: { slug } });
  }

  // ----- structure --------------------------------------------------------
  modulesWithLessons(courseId: string, db: DbClient = this.prisma) {
    return db.module.findMany({
      where: { courseId },
      orderBy: { position: 'asc' },
      include: {
        lessons: {
          orderBy: { position: 'asc' },
          include: { versions: { ...latest, select: { id: true, outcomes: true, reviewStatus: true, projectMilestones: true, assessment: { select: { id: true } } } } },
        },
      },
    });
  }

  lessonPrerequisites(courseId: string, db: DbClient = this.prisma) {
    return db.prerequisite.findMany({ where: { courseId, lessonId: { not: null }, requiredLessonId: { not: null } } });
  }

  requiredCourses(courseId: string, db: DbClient = this.prisma) {
    return db.prerequisite.findMany({
      where: { courseId, lessonId: null, requiredCourseId: { not: null } },
      include: { requiredCourse: { include: { versions: latest } } },
    });
  }

  /** True when the course is a required (non-optional) part of a learning path: only those unlock lesson by lesson. */
  async isInPath(courseId: string, db: DbClient = this.prisma): Promise<boolean> {
    return (await db.pathCourse.count({ where: { courseId, optional: false } })) > 0;
  }

  async isCourseCompleted(userId: string, courseId: string, db: DbClient = this.prisma): Promise<boolean> {
    const total = await db.lesson.count({ where: { courseId } });
    if (total === 0) return false;
    const done = await db.lessonProgress.count({ where: { userId, status: 'completed', lesson: { courseId } } });
    return done >= total;
  }

  progressFor(userId: string, courseId: string, db: DbClient = this.prisma) {
    return db.lessonProgress.findMany({ where: { userId, lesson: { courseId } } });
  }

  pathsContaining(courseId: string, db: DbClient = this.prisma) {
    return db.learningPath.findMany({
      where: { courses: { some: { courseId } } },
      include: { courses: { orderBy: { position: 'asc' }, include: { course: { include: { versions: latest } } } } },
    });
  }

  // ----- lesson content ---------------------------------------------------
  findLesson(courseId: string, lessonSlug: string, db: DbClient = this.prisma) {
    return db.lesson.findUnique({
      where: { courseId_slug: { courseId, slug: lessonSlug } },
      include: {
        module: { select: { title: true } },
        versions: {
          ...latest,
          include: { assessment: { select: { id: true, passMarkPercent: true, attemptsAllowed: true, shuffleOptions: true, _count: { select: { questions: true } } } } },
        },
      },
    });
  }

  // ----- progress writes (call inside a transaction) -----------------------
  ensureProgress(userId: string, lessonId: string, db: DbClient) {
    // ON CONFLICT DO NOTHING: no error (and no aborted transaction) if it already exists.
    return db.lessonProgress.createMany({ data: [{ userId, lessonId }], skipDuplicates: true });
  }

  /**
   * Row lock for the (user, lesson) progress row. Two concurrent requests for
   * the same learner and lesson (a double click, two tabs, a retry) queue here,
   * so completion is decided against a consistent view and exactly once.
   * Prisma has no `FOR UPDATE` API, hence raw SQL; both ids are bound
   * parameters. Must run inside `prisma.$transaction`.
   */
  async lockProgress(userId: string, lessonId: string, db: DbClient): Promise<void> {
    await db.$queryRaw`SELECT id FROM academy.lesson_progress WHERE user_id = ${userId}::uuid AND lesson_id = ${lessonId}::uuid FOR UPDATE`;
  }

  getProgress(userId: string, lessonId: string, db: DbClient) {
    return db.lessonProgress.findUniqueOrThrow({ where: { userId_lessonId: { userId, lessonId } } });
  }

  updateProgress(id: string, data: Prisma.LessonProgressUpdateInput, db: DbClient) {
    return db.lessonProgress.update({ where: { id }, data });
  }

  addEvent(userId: string, lessonId: string, lessonVersionId: string, type: string, db: DbClient) {
    return db.progressEvent.create({ data: { userId, lessonId, lessonVersionId, type } });
  }

  hasPassedAttempt(userId: string, assessmentId: string, db: DbClient) {
    return db.assessmentAttempt.count({ where: { userId, assessmentId, passed: true } }).then((n) => n > 0);
  }

  // ----- assessments ------------------------------------------------------
  /** Questions + options (INCLUDING answers) for server-side scoring only. */
  assessmentForScoring(lessonVersionId: string, db: DbClient = this.prisma) {
    return db.assessment.findUnique({
      where: { lessonVersionId },
      include: {
        lessonVersion: { select: { id: true, lessonId: true } },
        questions: { orderBy: { position: 'asc' }, include: { options: { orderBy: { position: 'asc' } } } },
      },
    });
  }

  findAttempt(id: string, db: DbClient) {
    return db.assessmentAttempt.findUnique({ where: { id } });
  }

  countAttempts(userId: string, assessmentId: string, db: DbClient) {
    return db.assessmentAttempt.count({ where: { userId, assessmentId } });
  }

  createAttempt(data: Prisma.AssessmentAttemptUncheckedCreateInput, db: DbClient) {
    // skipDuplicates => INSERT ... ON CONFLICT DO NOTHING; returns { count: 0 } for a duplicate id.
    return db.assessmentAttempt.createMany({ data: [data], skipDuplicates: true });
  }

  async listAttempts(userId: string, assessmentIds: string[], limit: number, offset: number) {
    const where = { userId, assessmentId: { in: assessmentIds } };
    const [items, total] = await Promise.all([
      this.prisma.assessmentAttempt.findMany({ where, orderBy: { createdAt: 'desc' }, take: limit, skip: offset }),
      this.prisma.assessmentAttempt.count({ where }),
    ]);
    return { items, total };
  }

  assessmentIdsForLesson(lessonId: string) {
    return this.prisma.assessment.findMany({ where: { lessonVersion: { lessonId } }, select: { id: true } });
  }

  // ----- answer-reveal gate (docs 03 §4) ------------------------------------
  /** Everything the reveal rule needs for a set of attempts of one learner. */
  async gateInfo(userId: string, assessmentIds: string[], db: DbClient = this.prisma) {
    const [attempts, assessments, reveals] = await Promise.all([
      db.assessmentAttempt.findMany({ where: { userId, assessmentId: { in: assessmentIds } }, orderBy: { createdAt: 'asc' }, select: { id: true, assessmentId: true } }),
      db.assessment.findMany({ where: { id: { in: assessmentIds } }, select: { id: true, attemptsAllowed: true } }),
      db.attemptReveal.findMany({ where: { userId, attempt: { assessmentId: { in: assessmentIds } } }, select: { attemptId: true } }),
    ]);
    const counts = new Map<string, number>();
    const ordinal = new Map<string, number>();
    for (const a of attempts) {
      const n = (counts.get(a.assessmentId) ?? 0) + 1;
      counts.set(a.assessmentId, n);
      ordinal.set(a.id, n);
    }
    return { counts, ordinal, allowed: new Map(assessments.map((a) => [a.id, a.attemptsAllowed])), revealed: new Set(reveals.map((r) => r.attemptId)) };
  }

  createReveal(attemptId: string, userId: string, db: DbClient = this.prisma) {
    return db.attemptReveal.createMany({ data: [{ attemptId, userId }], skipDuplicates: true });
  }

  // ----- dashboard evidence & guides ----------------------------------------
  /** All of a learner's attempts, oldest first, with the lesson they belong to. Used for the evidence / revisit views. */
  attemptsWithLesson(userId: string, db: DbClient = this.prisma) {
    return db.assessmentAttempt.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { id: true, assessmentId: true, percent: true, passed: true, createdAt: true, results: true, assessment: { select: { lessonVersion: { select: { lessonId: true } } } } },
    });
  }

  capstoneForPath(pathId: string, db: DbClient = this.prisma) {
    return db.capstoneDefinition.findFirst({ where: { pathId }, select: { id: true, slug: true, title: true } });
  }

  projectWithMilestones(userId: string, definitionId: string, db: DbClient = this.prisma) {
    return db.learnerProject.findUnique({
      where: { userId_definitionId: { userId, definitionId } },
      select: { milestones: { orderBy: { stage: 'asc' }, select: { stage: true, stageKey: true, status: true } } },
    });
  }

  lessonCount(courseId: string, db: DbClient = this.prisma) {
    return db.lesson.count({ where: { courseId } });
  }

  /** A guide, only if the learner is enrolled in a course whose lesson links to it. */
  async findGuideFor(userId: string, slug: string, db: DbClient = this.prisma) {
    const linked = await db.lessonVersion.count({ where: { setupGuideSlug: slug, lesson: { course: { enrolments: { some: { userId, revokedAt: null } } } } } });
    if (linked === 0) return null;
    return db.setupGuideVersion.findFirst({ where: { guide: { slug } }, orderBy: { version: 'desc' } });
  }

  guideTitle(slug: string, db: DbClient = this.prisma) {
    return db.setupGuideVersion.findFirst({ where: { guide: { slug } }, orderBy: { version: 'desc' }, select: { title: true } });
  }
}

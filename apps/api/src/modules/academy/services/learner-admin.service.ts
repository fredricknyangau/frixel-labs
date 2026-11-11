import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { IdentityService } from '../../identity/index.js';
import { AuditContext, AuditService } from '../../platform/index.js';
import { LearnerRepository } from '../repositories/learner.repository.js';

export interface EnrolmentView {
  courseSlug: string;
  since: string;
  revokedAt: string | null;
  completedLessons: number;
  totalLessons: number;
}

/**
 * The learner record a staff member may see (ADR-0017): enrolment, progress counts and capstone status.
 * It deliberately never queries journal entries, study sessions, focus blocks, lesson notes,
 * preferences, method trials, reviews-of-cards or reflection responses.
 * Identity (name, email, status) is added by the caller from Identity's public interface.
 */
@Injectable()
export class LearnerAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly learners: LearnerRepository,
    private readonly audit: AuditService,
    private readonly identity: IdentityService,
  ) {}

  /** Enrolments with completed/total lesson counts for many users at once. */
  async snapshots(userIds: string[]): Promise<Map<string, EnrolmentView[]>> {
    const result = new Map<string, EnrolmentView[]>(userIds.map((id) => [id, []]));
    if (userIds.length === 0) return result;
    const [enrolments, completed, totals] = await Promise.all([
      this.prisma.enrolment.findMany({
        where: { userId: { in: userIds } },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        include: { course: { select: { id: true, slug: true } } },
      }),
      this.prisma.$queryRaw<{ userId: string; courseId: string; completed: number }[]>`
        SELECT lp.user_id::text AS "userId", l.course_id::text AS "courseId", count(*)::int AS completed
        FROM academy.lesson_progress lp
        JOIN academy.lessons l ON l.id = lp.lesson_id
        WHERE lp.status = 'completed' AND lp.user_id = ANY(${userIds}::uuid[])
        GROUP BY lp.user_id, l.course_id`,
      this.prisma.lesson.groupBy({ by: ['courseId'], _count: { _all: true } }),
    ]);
    const done = new Map(completed.map((c) => [`${c.userId}:${c.courseId}`, c.completed]));
    const total = new Map(totals.map((t) => [t.courseId, t._count._all]));
    for (const e of enrolments) {
      result.get(e.userId)?.push({
        courseSlug: e.course.slug,
        since: e.createdAt.toISOString(),
        revokedAt: e.revokedAt?.toISOString() ?? null,
        completedLessons: done.get(`${e.userId}:${e.course.id}`) ?? 0,
        totalLessons: total.get(e.course.id) ?? 0,
      });
    }
    return result;
  }

  /** Capstone status for one learner: stages and their review state. No project body, no decision records. */
  async capstoneStatus(userId: string) {
    const projects = await this.prisma.learnerProject.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      include: { definition: { select: { slug: true, title: true } }, milestones: { orderBy: { stage: 'asc' } }, defenses: { orderBy: { createdAt: 'desc' }, take: 1 } },
    });
    return projects.map((p) => ({
      projectId: p.id,
      definitionSlug: p.definition.slug,
      title: p.title,
      stages: p.milestones.map((m) => ({ stage: m.stage, stageKey: m.stageKey, status: m.status })),
      lastDefenseOutcome: p.defenses[0]?.outcome ?? null,
    }));
  }

  async grant(ctx: AuditContext, userId: string, courseSlug: string, reason: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const course = await this.learners.findCourseBySlug(courseSlug, tx);
      if (!course) throw AppError.notFound(`No course "${courseSlug}"`);
      const existing = await tx.enrolment.findUnique({ where: { userId_courseId: { userId, courseId: course.id } } });
      if (existing && !existing.revokedAt) throw AppError.conflict('This learner already has access to the course.');
      // source keeps its existing allowed value; provenance is granted_by + the audit row (UNATTENDED-LOG D20).
      await this.learners.grant(course.id, userId, `admin:${ctx.actor.userId}`, tx);
      await this.audit.record(tx, {
        ...ctx,
        action: 'academy.access.granted',
        targetType: 'user',
        targetId: userId,
        before: { course_slug: courseSlug, access: existing ? 'revoked' : 'none' },
        after: { course_slug: courseSlug, access: 'active', via: 'admin' },
        reason,
        reasonRequired: true,
      });
    });
  }

  async revoke(ctx: AuditContext, userId: string, courseSlug: string, reason: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const course = await this.learners.findCourseBySlug(courseSlug, tx);
      if (!course) throw AppError.notFound(`No course "${courseSlug}"`);
      const revoked = await this.learners.revoke(course.id, userId, new Date(), tx);
      if (revoked.count !== 1) throw AppError.conflict('This learner has no active access to the course.');
      await this.audit.record(tx, {
        ...ctx,
        action: 'academy.access.revoked',
        targetType: 'user',
        targetId: userId,
        before: { course_slug: courseSlug, access: 'active' },
        after: { course_slug: courseSlug, access: 'revoked' },
        reason,
        reasonRequired: true,
      });
    });
  }

  /**
   * Returns a learner's full email (ADR-0021). A user id that is not a learner answers 404, exactly like a
   * missing one. The audit row is written in a transaction and the address is returned only after it
   * commits; the row stores the target id only.
   */
  async revealEmail(ctx: AuditContext, userId: string): Promise<string> {
    const account = await this.identity.getAccount(userId);
    if (!account || !account.roles.includes('learner')) throw AppError.notFound('Learner not found');
    await this.prisma.$transaction((tx) => this.audit.record(tx, { ...ctx, action: 'academy.learner.email_revealed', targetType: 'user', targetId: userId }));
    return account.email;
  }

  /** Counts for the overview. */
  async awaitingReviewCount(): Promise<number> {
    return this.prisma.milestoneSubmission.count({ where: { review: null, milestone: { status: 'submitted' } } });
  }
}


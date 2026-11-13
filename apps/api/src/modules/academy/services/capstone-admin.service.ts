import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { decodeCursor, encodeCursor } from '../../../core/pagination/keyset.js';
import { IdentityService } from '../../identity/index.js';
import { AuditContext, AuditService, maskEmail } from '../../platform/index.js';
import { RUBRIC } from '../domain/capstone.js';
import { CapstoneService } from './capstone.service.js';

export type SubmissionStatus = 'pending' | 'reviewed';

/**
 * Capstone review for staff (Admin v1 slice 3): replaces list-submissions, review-submission and
 * record-defense. The review rules live in CapstoneService (single implementation); this class adds
 * audit rows INSIDE the same transaction. A learner's message to the reviewer is exposed as `message`
 * (not `notes`): it is the submission itself, shared with reviewers on purpose, and is not one of the
 * private categories in ADR-0017.
 */
@Injectable()
export class CapstoneAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capstone: CapstoneService,
    private readonly audit: AuditService,
    private readonly identity: IdentityService,
  ) {}

  rubric() {
    return [...RUBRIC];
  }

  async listSubmissions(status: SubmissionStatus, limit = 50) {
    const rows = await this.prisma.milestoneSubmission.findMany({
      where: status === 'pending' ? { review: null, milestone: { status: 'submitted' } } : { review: { isNot: null } },
      orderBy: status === 'pending' ? [{ createdAt: 'asc' }, { id: 'asc' }] : [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
      include: { review: true, milestone: { include: { project: { select: { id: true, userId: true, title: true } } } } },
    });
    return rows.map((s) => this.view(s));
  }

  async getSubmission(id: string) {
    const s = await this.prisma.milestoneSubmission.findUnique({
      where: { id },
      include: { review: true, milestone: { include: { project: { select: { id: true, userId: true, title: true } } } } },
    });
    if (!s) throw AppError.notFound('Submission not found');
    return this.view(s);
  }

  async review(ctx: AuditContext, submissionId: string, input: { decision: string; scores: unknown; feedback: string }) {
    const reviewer = `${ctx.actor.role ?? 'staff'}:${ctx.actor.userId}`;
    return this.capstone.review({ submissionId, reviewer, ...input }, async (tx, review) => {
      await this.audit.record(tx, {
        ...ctx,
        action: 'academy.submission.reviewed',
        targetType: 'submission',
        targetId: submissionId,
        before: { milestone_status: 'submitted' },
        after: { decision: review.decision, scores: review.scores, milestone_status: review.milestoneStatus },
        reason: input.feedback.trim().slice(0, 500), // the reviewer's feedback is the reason
        reasonRequired: true,
      });
    });
  }

  /**
   * Capstone definitions with how many learners sit at each of the 8 stages (ADR-0022 slice C). Per stage:
   * `submitted` = waiting for review, `accepted` = done, `in_progress` = the learner is working on it now
   * (revision requested, or not started yet but every earlier stage is accepted).
   */
  async definitions() {
    const [defs, stages] = await Promise.all([
      this.prisma.$queryRaw<{ slug: string; title: string; level: string; path_slug: string; projects: number }[]>`
        SELECT d.slug, d.title, d.level, p.slug AS path_slug,
               (SELECT count(*)::int FROM academy.learner_projects lp WHERE lp.definition_id = d.id) AS projects
        FROM academy.capstone_definitions d JOIN academy.learning_paths p ON p.id = d.path_id
        ORDER BY d.slug`,
      this.prisma.$queryRaw<{ slug: string; stage: number; stage_key: string; in_progress: number; submitted: number; accepted: number }[]>`
        WITH m AS (
          SELECT lp.definition_id, ms.stage, ms.stage_key, ms.status,
                 coalesce(bool_and(ms.status = 'accepted') OVER (PARTITION BY ms.project_id ORDER BY ms.stage ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), true) AS earlier_accepted
          FROM academy.milestones ms JOIN academy.learner_projects lp ON lp.id = ms.project_id
        )
        SELECT d.slug, m.stage, m.stage_key,
               count(*) FILTER (WHERE m.status = 'revision_requested' OR (m.status = 'not_started' AND m.earlier_accepted))::int AS in_progress,
               count(*) FILTER (WHERE m.status = 'submitted')::int AS submitted,
               count(*) FILTER (WHERE m.status = 'accepted')::int AS accepted
        FROM m JOIN academy.capstone_definitions d ON d.id = m.definition_id
        GROUP BY d.slug, m.stage, m.stage_key ORDER BY d.slug, m.stage`,
    ]);
    return defs.map((d) => ({
      slug: d.slug,
      title: d.title,
      level: d.level,
      path_slug: d.path_slug,
      projects: d.projects,
      by_stage: stages.filter((s) => s.slug === d.slug).map((s) => ({ stage: s.stage, stage_key: s.stage_key, in_progress: s.in_progress, submitted: s.submitted, accepted: s.accepted })),
    }));
  }

  /** Projects for one capstone, newest first (keyset). The current stage is the first one not yet accepted. 404 for an unknown capstone. */
  async projectsFor(slug: string, opts: { limit: number; cursor?: string }) {
    const def = await this.prisma.capstoneDefinition.findUnique({ where: { slug }, select: { id: true } });
    if (!def) throw AppError.notFound('Capstone not found');
    const cursor = opts.cursor ? decodeCursor(opts.cursor) : null;
    const rows = await this.prisma.$queryRaw<
      { project_id: string; user_id: string; title: string; created_iso: string; current_stage: number; current_stage_key: string; status: string; last_submission_at: Date | null }[]
    >`
      SELECT p.id::text AS project_id, p.user_id::text, p.title,
             to_char(p.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_iso,
             coalesce(cur.stage, 8) AS current_stage, coalesce(cur.stage_key, 'evaluation') AS current_stage_key,
             coalesce(cur.status, 'accepted') AS status,
             (SELECT max(s.created_at) FROM academy.milestone_submissions s JOIN academy.milestones m2 ON m2.id = s.milestone_id WHERE m2.project_id = p.id) AS last_submission_at
      FROM academy.learner_projects p
      LEFT JOIN LATERAL (
        SELECT m.stage, m.stage_key, m.status FROM academy.milestones m WHERE m.project_id = p.id AND m.status <> 'accepted' ORDER BY m.stage LIMIT 1
      ) cur ON true
      WHERE p.definition_id = ${def.id}::uuid
        AND (${cursor?.t ?? null}::timestamptz IS NULL OR (p.created_at, p.id) < (${cursor?.t ?? null}::timestamptz, ${cursor?.id ?? null}::uuid))
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT ${opts.limit + 1}`;
    const page = rows.slice(0, opts.limit);
    const people = await this.identity.getUserSummaries(page.map((r) => r.user_id));
    const last = page[page.length - 1];
    return {
      items: page.map((r) => {
        const person = people.get(r.user_id);
        return {
          project_id: r.project_id,
          title: r.title,
          learner: { user_id: r.user_id, display_name: person?.displayName ?? 'Unknown learner', email_masked: person ? maskEmail(person.email) : '' },
          current_stage: r.current_stage,
          current_stage_key: r.current_stage_key,
          status: r.status,
          last_submission_at: r.last_submission_at?.toISOString() ?? null,
        };
      }),
      nextCursor: rows.length > opts.limit && last ? encodeCursor(last.created_iso, last.project_id) : null,
    };
  }

  async listProjects(limit = 100) {
    const projects = await this.prisma.learnerProject.findMany({
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
      include: {
        definition: { select: { title: true } },
        milestones: { orderBy: { stage: 'asc' }, select: { stage: true, stageKey: true, status: true } },
        defenses: { orderBy: { createdAt: 'desc' }, select: { id: true, format: true, outcome: true, createdAt: true } },
      },
    });
    return projects.map((p) => ({
      id: p.id,
      userId: p.userId,
      title: p.title,
      definitionTitle: p.definition.title,
      createdAt: p.createdAt.toISOString(),
      stages: p.milestones,
      defenses: p.defenses.map((d) => ({ id: d.id, format: d.format, outcome: d.outcome, recordedAt: d.createdAt.toISOString() })),
    }));
  }

  async recordDefense(
    ctx: AuditContext,
    projectId: string,
    input: { format: string; recordingUrl?: string; questions: string[]; changeTaskResult: string; outcome: string; remarks?: string },
  ) {
    const reviewer = `${ctx.actor.role ?? 'staff'}:${ctx.actor.userId}`;
    return this.capstone.recordDefense(
      { projectId, format: input.format, recordingUrl: input.recordingUrl, questions: input.questions, changeTaskResult: input.changeTaskResult, outcome: input.outcome, notes: input.remarks, reviewer },
      async (tx, defense) => {
        await this.audit.record(tx, {
          ...ctx,
          action: 'academy.defense.recorded',
          targetType: 'project',
          targetId: projectId,
          after: { defense_id: defense.id, format: defense.format, outcome: defense.outcome },
          reason: input.changeTaskResult.trim().slice(0, 500),
          reasonRequired: true,
        });
      },
    );
  }

  private view(s: {
    id: string;
    version: number;
    links: unknown;
    notes: string;
    createdAt: Date;
    review: null | { reviewer: string; decision: string; scores: unknown; feedback: string; createdAt: Date };
    milestone: { stage: number; stageKey: string; status: string; project: { id: string; userId: string; title: string } };
  }) {
    return {
      id: s.id,
      projectId: s.milestone.project.id,
      projectTitle: s.milestone.project.title,
      learnerId: s.milestone.project.userId,
      stage: s.milestone.stage,
      stageKey: s.milestone.stageKey,
      milestoneStatus: s.milestone.status,
      version: s.version,
      links: s.links as string[],
      message: s.notes,
      submittedAt: s.createdAt.toISOString(),
      review: s.review && {
        reviewer: s.review.reviewer,
        decision: s.review.decision,
        scores: s.review.scores as Record<string, number>,
        feedback: s.review.feedback,
        reviewedAt: s.review.createdAt.toISOString(),
      },
    };
  }
}

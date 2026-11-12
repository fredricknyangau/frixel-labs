import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { AuditContext, AuditService } from '../../platform/index.js';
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

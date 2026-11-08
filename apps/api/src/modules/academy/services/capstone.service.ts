import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { canSubmit, linkProblems, reviewProblems, STAGES, type MilestoneStatus } from '../domain/capstone.js';

const latestSubmission = {
  orderBy: { version: 'desc' as const },
  include: { review: true },
};

/** Capstone pilot: learner side (project, submissions) and operator side (reviews via CLI). */
@Injectable()
export class CapstoneService {
  constructor(private readonly prisma: PrismaService) {}

  /** 404 unless the learner has an active enrolment in a course of the capstone's path. */
  private async requireDefinition(userId: string, slug: string) {
    const def = await this.prisma.capstoneDefinition.findFirst({
      where: { slug, path: { courses: { some: { course: { enrolments: { some: { userId, revokedAt: null } } } } } } },
    });
    if (!def) throw AppError.notFound('Capstone not found');
    return def;
  }

  async get(userId: string, slug: string) {
    const def = await this.requireDefinition(userId, slug);
    const project = await this.prisma.learnerProject.findUnique({
      where: { userId_definitionId: { userId, definitionId: def.id } },
      include: { milestones: { orderBy: { stage: 'asc' }, include: { submissions: latestSubmission } } },
    });
    return {
      definition: { slug: def.slug, title: def.title, brief: def.brief, level: def.level, clientBrief: def.clientBrief },
      stages: STAGES.map((s) => ({ ...s })),
      project: project && {
        id: project.id, title: project.title, summary: project.summary,
        milestones: project.milestones.map((m) => ({
          stage: m.stage, key: m.stageKey, status: m.status,
          latestSubmission: m.submissions[0] && this.submissionView(m.submissions[0]),
        })),
      },
    };
  }

  async createProject(userId: string, slug: string, input: { title: string; summary: string }) {
    const def = await this.requireDefinition(userId, slug);
    await this.prisma.$transaction(async (tx) => {
      // skipDuplicates: creating twice is harmless (ON CONFLICT DO NOTHING), so a double click cannot error.
      await tx.learnerProject.createMany({ data: [{ userId, definitionId: def.id, title: input.title.trim(), summary: input.summary.trim() }], skipDuplicates: true });
      const project = await tx.learnerProject.findUniqueOrThrow({ where: { userId_definitionId: { userId, definitionId: def.id } } });
      await tx.milestone.createMany({ data: STAGES.map((s) => ({ projectId: project.id, stage: s.stage, stageKey: s.key })), skipDuplicates: true });
    });
    return this.get(userId, slug);
  }

  async submit(userId: string, slug: string, stage: number, input: { links: unknown; notes: string }) {
    const def = await this.requireDefinition(userId, slug);
    const problems = linkProblems(input.links);
    if (problems.length > 0) throw AppError.validation('Links are not valid', { links: problems });
    const milestone = await this.prisma.milestone.findFirst({ where: { stage, project: { userId, definitionId: def.id } } });
    if (!milestone) throw AppError.notFound('Milestone not found'); // no project yet, or bad stage

    await this.prisma.$transaction(async (tx) => {
      // Lock the milestone row: two concurrent submissions queue here, so exactly one wins
      // and version numbers stay gap-free. (Prisma has no row-lock API => parameterised raw SQL.)
      await tx.$queryRaw`SELECT id FROM academy.milestones WHERE id = ${milestone.id}::uuid FOR UPDATE`;
      const fresh = await tx.milestone.findUniqueOrThrow({ where: { id: milestone.id } });
      if (!canSubmit(fresh.status as MilestoneStatus)) throw AppError.conflict(`This milestone is ${fresh.status.replace('_', ' ')} and cannot be submitted now`);
      const count = await tx.milestoneSubmission.count({ where: { milestoneId: milestone.id } });
      await tx.milestoneSubmission.create({ data: { milestoneId: milestone.id, version: count + 1, links: input.links as Prisma.InputJsonValue, notes: input.notes.trim() } });
      await tx.milestone.update({ where: { id: milestone.id }, data: { status: 'submitted' } });
    });
    return this.history(userId, slug, stage);
  }

  /** Full evidence and review history for one milestone (newest first). */
  async history(userId: string, slug: string, stage: number) {
    const def = await this.requireDefinition(userId, slug);
    const m = await this.prisma.milestone.findFirst({
      where: { stage, project: { userId, definitionId: def.id } },
      include: { submissions: { orderBy: { version: 'desc' }, include: { review: true } } },
    });
    if (!m) throw AppError.notFound('Milestone not found');
    return { stage: m.stage, key: m.stageKey, status: m.status, submissions: m.submissions.map((s) => this.submissionView(s)) };
  }

  // ----- operator side (CLI) ------------------------------------------------

  async seedPilotDefinition(pathSlug: string) {
    const path = await this.prisma.learningPath.findUnique({ where: { slug: pathSlug } });
    if (!path) throw AppError.notFound(`No path "${pathSlug}"`);
    const data = {
      pathId: path.id,
      title: 'Capstone project',
      brief: 'Take a small project through the eight SDLC stages and explain your decisions. Evidence is links and notes only; do not submit secrets or real users\' personal data.',
      level: 'foundation',
    };
    const existing = await this.prisma.capstoneDefinition.findUnique({ where: { slug: `${pathSlug}-capstone` } });
    // A definition published from content (with a client brief) is never overwritten by this fallback seed.
    return this.prisma.capstoneDefinition.upsert({ where: { slug: `${pathSlug}-capstone` }, create: { slug: `${pathSlug}-capstone`, ...data }, update: existing?.clientBrief ? {} : data });
  }

  async pendingSubmissions() {
    const rows = await this.prisma.milestoneSubmission.findMany({
      where: { review: null, milestone: { status: 'submitted' } },
      orderBy: { createdAt: 'asc' },
      include: { milestone: { include: { project: true } } },
    });
    return rows.map((s) => ({ submissionId: s.id, project: s.milestone.project.title, stage: s.milestone.stage, stageKey: s.milestone.stageKey, version: s.version, links: s.links, notes: s.notes, submittedAt: s.createdAt }));
  }

  /**
   * `afterWrite` (admin console) runs INSIDE the same transaction, after the review and the milestone
   * update, so the audit row commits or rolls back with them. The CLI passes nothing.
   */
  async review(
    input: { submissionId: string; reviewer: string; decision: string; scores: unknown; feedback: string },
    afterWrite?: (tx: Prisma.TransactionClient, review: { id: string; decision: string; scores: unknown; milestoneStatus: string }) => Promise<void>,
  ) {
    const problems = reviewProblems(input.decision, input.scores);
    if (!input.feedback.trim()) problems.push('feedback is required (reviewers must give actionable feedback)');
    if (problems.length > 0) throw AppError.validation('Review is not valid', { review: problems });

    return this.prisma.$transaction(async (tx) => {
      const sub = await tx.milestoneSubmission.findUnique({ where: { id: input.submissionId } });
      if (!sub) throw AppError.notFound('Submission not found');
      await tx.$queryRaw`SELECT id FROM academy.milestones WHERE id = ${sub.milestoneId}::uuid FOR UPDATE`;
      const milestone = await tx.milestone.findUniqueOrThrow({ where: { id: sub.milestoneId }, include: { submissions: { orderBy: { version: 'desc' }, take: 1 } } });
      if (milestone.status !== 'submitted' || milestone.submissions[0]?.id !== sub.id) throw AppError.conflict('Only the latest submission of a milestone awaiting review can be reviewed');
      if (await tx.review.findUnique({ where: { submissionId: sub.id } })) throw AppError.conflict('This submission was already reviewed');
      const review = await tx.review.create({ data: { submissionId: sub.id, reviewer: input.reviewer, decision: input.decision, scores: input.scores as Prisma.InputJsonValue, feedback: input.feedback.trim() } });
      const milestoneStatus = input.decision === 'accepted' ? 'accepted' : 'revision_requested';
      await tx.milestone.update({ where: { id: milestone.id }, data: { status: milestoneStatus } });
      if (afterWrite) await afterWrite(tx, { id: review.id, decision: review.decision, scores: review.scores, milestoneStatus });
      return review;
    });
  }

  private submissionView(s: { id: string; version: number; links: unknown; notes: string; createdAt: Date; review: null | { reviewer: string; decision: string; scores: unknown; feedback: string; createdAt: Date } }) {
    return {
      id: s.id, version: s.version, links: s.links as string[], notes: s.notes, submittedAt: s.createdAt.toISOString(),
      review: s.review && { reviewer: s.review.reviewer, decision: s.review.decision, scores: s.review.scores as Record<string, number>, feedback: s.review.feedback, reviewedAt: s.review.createdAt.toISOString() },
    };
  }

  // ----- v2: decision records (G7), AI-use disclosure (G8), defence (G1/G7) ------
  private async requireProject(userId: string, slug: string) {
    const def = await this.requireDefinition(userId, slug);
    const project = await this.prisma.learnerProject.findUnique({ where: { userId_definitionId: { userId, definitionId: def.id } } });
    if (!project) throw AppError.notFound('Start your project first');
    return project;
  }

  async decisionRecords(userId: string, slug: string) {
    const project = await this.requireProject(userId, slug);
    const rows = await this.prisma.decisionRecord.findMany({ where: { projectId: project.id }, orderBy: [{ recordKey: 'asc' }, { version: 'desc' }] });
    const latest = new Map<string, (typeof rows)[number] & { versions: number }>();
    for (const r of rows) { const cur = latest.get(r.recordKey); if (cur) cur.versions += 1; else latest.set(r.recordKey, { ...r, versions: 1 }); }
    return { items: [...latest.values()].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).map((r) => this.recordView(r, r.versions)) };
  }

  async createDecisionRecord(userId: string, slug: string, input: DecisionInput) {
    const project = await this.requireProject(userId, slug);
    const r = await this.prisma.decisionRecord.create({ data: { projectId: project.id, recordKey: randomUUID(), version: 1, ...trimAll(input) } });
    return this.recordView(r, 1);
  }

  /** Editing never overwrites: it writes version n+1 (versions are immutable). */
  async reviseDecisionRecord(userId: string, slug: string, recordKey: string, input: DecisionInput) {
    const project = await this.requireProject(userId, slug);
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM academy.learner_projects WHERE id = ${project.id}::uuid FOR UPDATE`; // serialise concurrent edits
      const current = await tx.decisionRecord.findFirst({ where: { recordKey, projectId: project.id }, orderBy: { version: 'desc' } });
      if (!current) throw AppError.notFound('Decision record not found');
      const r = await tx.decisionRecord.create({ data: { projectId: project.id, recordKey, version: current.version + 1, ...trimAll(input) } });
      return this.recordView(r, r.version);
    });
  }

  async decisionRecordHistory(userId: string, slug: string, recordKey: string) {
    const project = await this.requireProject(userId, slug);
    const rows = await this.prisma.decisionRecord.findMany({ where: { recordKey, projectId: project.id }, orderBy: { version: 'desc' } });
    if (rows.length === 0) throw AppError.notFound('Decision record not found');
    return { items: rows.map((r) => this.recordView(r, rows.length)) };
  }

  async aiDisclosure(userId: string, slug: string) {
    const project = await this.requireProject(userId, slug);
    const d = await this.prisma.aiUseDisclosure.findUnique({ where: { projectId: project.id } });
    return { disclosure: d && { toolsUsed: d.toolsUsed, usedFor: d.usedFor, verified: d.verified, updatedAt: d.updatedAt.toISOString() } };
  }

  async putAiDisclosure(userId: string, slug: string, input: { toolsUsed: string; usedFor: string; verified: string }) {
    const project = await this.requireProject(userId, slug);
    const data = trimAll(input);
    await this.prisma.aiUseDisclosure.upsert({ where: { projectId: project.id }, create: { projectId: project.id, ...data }, update: data });
    return this.aiDisclosure(userId, slug);
  }

  async defenses(userId: string, slug: string) {
    const project = await this.requireProject(userId, slug);
    const rows = await this.prisma.capstoneDefense.findMany({ where: { projectId: project.id }, orderBy: { createdAt: 'desc' } });
    return { items: rows.map((d) => ({ id: d.id, format: d.format, outcome: d.outcome, reviewerQuestions: d.reviewerQuestions, changeTaskResult: d.changeTaskResult, notes: d.notes, createdAt: d.createdAt.toISOString() })) };
  }

  /** Reviewer side (CLI). Records the defence outcome; append-only. */
  async recordDefense(
    input: { projectId: string; format: string; recordingUrl?: string; questions: string[]; changeTaskResult: string; outcome: string; notes?: string; reviewer: string },
    afterWrite?: (tx: Prisma.TransactionClient, defense: { id: string; format: string; outcome: string }) => Promise<void>,
  ) {
    if (!['live', 'recorded'].includes(input.format)) throw AppError.validation('format must be live or recorded');
    if (!['passed', 'revisit'].includes(input.outcome)) throw AppError.validation('outcome must be passed or revisit');
    if (input.format === 'recorded' && !input.recordingUrl) throw AppError.validation('a recorded defence needs a recording URL');
    if (input.recordingUrl && linkProblems([input.recordingUrl]).length > 0) throw AppError.validation('recording URL must be an https link');
    if (!(await this.prisma.learnerProject.findUnique({ where: { id: input.projectId } }))) throw AppError.notFound('Project not found');
    return this.prisma.$transaction(async (tx) => {
      const defense = await tx.capstoneDefense.create({ data: { projectId: input.projectId, format: input.format, recordingUrl: input.recordingUrl ?? null, reviewerQuestions: input.questions, changeTaskResult: input.changeTaskResult, outcome: input.outcome, notes: input.notes ?? '', reviewer: input.reviewer } });
      if (afterWrite) await afterWrite(tx, { id: defense.id, format: defense.format, outcome: defense.outcome });
      return defense;
    });
  }

  private recordView(r: { recordKey: string; version: number; title: string; context: string; options: string; decision: string; consequences: string; createdAt: Date }, versions: number) {
    return { id: r.recordKey, version: r.version, versions, title: r.title, context: r.context, options: r.options, decision: r.decision, consequences: r.consequences, createdAt: r.createdAt.toISOString() };
  }
}

export interface DecisionInput { title: string; context: string; options: string; decision: string; consequences: string }
const trimAll = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, String(v).trim()])) as T;

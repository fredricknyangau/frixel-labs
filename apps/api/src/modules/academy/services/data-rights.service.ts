import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { IdentityService } from '../../identity/index.js';
import { AuditContext, AuditService } from '../../platform/index.js';
import { isErasedEmail, sameEmail, snakeKeys } from '../domain/data-rights.js';

export interface PersonAcademySummary {
  enrolments: number;
  access_requests: number;
  invites: number;
  has_portfolio: boolean;
}

type Doc = Record<string, unknown>;
const iso = (d: Date | null | undefined) => d?.toISOString() ?? null;
const grantedVia = (g: string) => g.split(':')[0] ?? 'unknown'; // 'admin:<id>' -> 'admin': never another person's id

/**
 * Data rights (ADR-0022, Kenya Data Protection Act, 2019): the staff data-access export, the learner's own export and
 * the erasure. The staff export holds the learner RECORD only and excludes every ADR-0017 private category. The owner
 * may download everything, private categories included. Audit rows carry counts, never content.
 */
@Injectable()
export class DataRightsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly identity: IdentityService,
    private readonly audit: AuditService,
  ) {}

  /** Which of these users have Academy involvement (an enrolment). Used for the People list "areas". */
  async academyUserIds(userIds: string[]): Promise<Set<string>> {
    if (userIds.length === 0) return new Set();
    const rows = await this.prisma.$queryRaw<{ user_id: string }[]>`SELECT DISTINCT user_id::text AS user_id FROM academy.enrolments WHERE user_id = ANY(${userIds}::uuid[])`;
    return new Set(rows.map((r) => r.user_id));
  }

  /**
   * Counts for the People detail page. Null when the person has no Academy footprint. Invites alone do not count: every
   * account (staff included) arrived through an invite, which says nothing about the Academy.
   */
  async summary(userId: string, email: string): Promise<PersonAcademySummary | null> {
    const [enrolments, accessRequests, invites, portfolio] = await Promise.all([
      this.prisma.enrolment.count({ where: { userId } }),
      this.prisma.accessRequest.count({ where: { email } }),
      this.identity.countInvitesFor(userId, email),
      this.prisma.portfolio.count({ where: { userId } }),
    ]);
    if (enrolments + accessRequests + portfolio === 0) return null;
    return { enrolments, access_requests: accessRequests, invites, has_portfolio: portfolio > 0 };
  }

  /** The learner record both exports share. Explicit field lists: nothing is `select *`. */
  private async record(userId: string, email: string): Promise<Doc> {
    const [enrolments, progress, attempts, projects, requests, portfolio, feedback] = await Promise.all([
      this.prisma.enrolment.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, include: { course: { select: { slug: true } } } }),
      this.prisma.lessonProgress.findMany({ where: { userId }, orderBy: { updatedAt: 'asc' }, include: { lesson: { select: { slug: true, course: { select: { slug: true } } } } } }),
      this.prisma.assessmentAttempt.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, include: { assessment: { select: { lessonVersion: { select: { lesson: { select: { slug: true, course: { select: { slug: true } } } } } } } } } }),
      this.prisma.learnerProject.findMany({
        where: { userId },
        orderBy: { createdAt: 'asc' },
        include: {
          definition: { select: { slug: true } },
          milestones: { orderBy: { stage: 'asc' }, include: { submissions: { orderBy: { version: 'asc' }, include: { review: true } } } },
          defenses: { orderBy: { createdAt: 'asc' } },
        },
      }),
      this.prisma.accessRequest.findMany({ where: { email }, orderBy: { createdAt: 'asc' } }),
      this.prisma.portfolio.findUnique({ where: { userId }, include: { items: { orderBy: { position: 'asc' } } } }),
      this.prisma.pilotFeedback.findMany({ where: { userId }, orderBy: { createdAt: 'asc' } }),
    ]);
    const decisions = requests.length > 0 ? await this.prisma.accessRequestDecision.findMany({ where: { requestId: { in: requests.map((r) => r.id) } } }) : [];
    return {
      enrolments: enrolments.map((e) => ({ course_slug: e.course.slug, source: e.source, granted_via: grantedVia(e.grantedBy), created_at: iso(e.createdAt), revoked_at: iso(e.revokedAt) })),
      lesson_progress: progress.map((p) => ({ course_slug: p.lesson.course.slug, lesson_slug: p.lesson.slug, status: p.status, first_viewed_at: iso(p.firstViewedAt), last_viewed_at: iso(p.lastViewedAt), understood_at: iso(p.understoodAt), first_completed_at: iso(p.firstCompletedAt) })),
      assessment_attempts: attempts.map((a) => {
        const lesson = a.assessment.lessonVersion.lesson;
        return { course_slug: lesson.course.slug, lesson_slug: lesson.slug, created_at: iso(a.createdAt), score: a.score, max_score: a.maxScore, percent: a.percent, passed: a.passed, answers: a.answers };
      }),
      capstone_projects: projects.map((p) => ({
        id: p.id, capstone: p.definition.slug, title: p.title, summary: p.summary, created_at: iso(p.createdAt),
        milestones: p.milestones.map((m) => ({
          stage: m.stage, stage_key: m.stageKey, status: m.status,
          submissions: m.submissions.map((s) => ({
            version: s.version, links: s.links, message_to_reviewer: s.notes, created_at: iso(s.createdAt),
            review: s.review && { decision: s.review.decision, scores: s.review.scores, feedback: s.review.feedback, created_at: iso(s.review.createdAt) },
          })),
        })),
        defenses: p.defenses.map((d) => ({ format: d.format, recording_url: d.recordingUrl, questions: d.reviewerQuestions, change_task_result: d.changeTaskResult, outcome: d.outcome, remarks: d.notes, created_at: iso(d.createdAt) })),
      })),
      access_requests: requests.map((r) => {
        const d = decisions.find((x) => x.requestId === r.id);
        return {
          name: r.name, email: r.email, course_slug: r.courseSlug, experience_level: r.experienceLevel, hours_per_week: r.hoursPerWeek, device: r.device, motivation: r.motivation, consent_at: iso(r.consentAt), created_at: iso(r.createdAt),
          decision: d && { decision: d.decision, decided_at: iso(d.decidedAt), reason: d.reason },
        };
      }),
      portfolio: portfolio && {
        slug: portfolio.slug, headline: portfolio.headline, is_public: portfolio.isPublic, consented_at: iso(portfolio.consentedAt), revoked_at: iso(portfolio.revokedAt),
        hidden_at: iso(portfolio.hiddenAt), hidden_reason: portfolio.hiddenReason, items: portfolio.items.map((i) => ({ kind: i.kind, ref_id: i.refId })),
      },
      pilot_feedback: feedback.map((f) => ({ text: f.text, page: f.page, created_at: iso(f.createdAt), status: f.status, staff_note: f.staffNote })),
    };
  }

  private counts(doc: Doc): Record<string, number> {
    return Object.fromEntries(Object.entries(doc).map(([k, v]) => [k, Array.isArray(v) ? v.length : v ? 1 : 0]));
  }

  /**
   * Staff data-access export: the learner record only, NEVER an ADR-0017 private category. The audit row is written
   * before the document is returned and holds row counts per section only.
   */
  async exportForStaff(ctx: AuditContext, userId: string): Promise<{ filename: string; document: Doc }> {
    const account = await this.identity.exportAccount(userId);
    if (!account) throw AppError.notFound('Person not found');
    const record = await this.record(userId, account.profile.email);
    const document: Doc = { exported_at: new Date().toISOString(), kind: 'staff_data_access_export', ...account, ...record };
    await this.prisma.$transaction((tx) => this.audit.record(tx, { ...ctx, action: 'platform.dsar.exported', targetType: 'user', targetId: userId, after: { sections: this.counts(document) } }));
    return { filename: `frixel-export-${userId}-${new Date().toISOString().slice(0, 10)}.json`, document };
  }

  /**
   * The learner's own download (ADR-0017 amended): the same record plus every private category. Returned only to the
   * signed-in owner (the id comes from the session). Journal entries the learner deleted are not included.
   */
  async exportForOwner(userId: string): Promise<Doc> {
    const account = await this.identity.exportAccount(userId);
    if (!account) throw AppError.notFound('Account not found');
    const record = await this.record(userId, account.profile.email);
    const [preferences, trials, sessions, blocks, journal, reviewItems, twigs, notes, setup, reflections, decisionRecords, disclosures, learnerProfile, studyWindows] = await Promise.all([
      this.prisma.learnerPreference.findMany({ where: { userId } }),
      this.prisma.methodTrial.findMany({ where: { userId } }),
      this.prisma.studySession.findMany({ where: { userId } }),
      this.prisma.focusBlock.findMany({ where: { userId } }),
      this.prisma.journalEntry.findMany({ where: { userId, deletedAt: null } }),
      this.prisma.reviewItem.findMany({ where: { userId } }),
      this.prisma.mapTwig.findMany({ where: { userId } }),
      this.prisma.lessonNote.findMany({ where: { userId } }),
      this.prisma.setupProgress.findMany({ where: { userId } }),
      this.prisma.reflectionResponse.findMany({ where: { userId } }),
      this.prisma.decisionRecord.findMany({ where: { project: { userId } }, orderBy: [{ recordKey: 'asc' }, { version: 'asc' }] }),
      this.prisma.aiUseDisclosure.findMany({ where: { project: { userId } } }),
      this.prisma.learnerProfile.findMany({ where: { userId } }),
      this.prisma.studyWindow.findMany({ where: { userId }, orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }] }),
    ]);
    const priv: Doc = {
      private: {
        preferences: preferences.map((r) => snakeKeys(r)),
        method_trials: trials.map((r) => snakeKeys(r)),
        study_sessions: sessions.map((r) => snakeKeys(r)),
        focus_blocks: blocks.map((r) => snakeKeys(r)),
        journal_entries: journal.map((r) => snakeKeys(r)),
        review_items: reviewItems.map((r) => snakeKeys(r)),
        map_twigs: twigs.map((r) => snakeKeys(r)),
        lesson_notes: notes.map((r) => snakeKeys(r)),
        setup_progress: setup.map((r) => snakeKeys(r)),
        reflection_responses: reflections.map((r) => snakeKeys(r)),
        decision_records: decisionRecords.map((r) => snakeKeys(r)),
        ai_use_disclosures: disclosures.map((r) => snakeKeys(r)),
        // ADR-0024. Nested under `private` (the top-level `profile` key is the account record).
        learner_profile: learnerProfile.map((r) => snakeKeys(r)),
        study_windows: studyWindows.map((r) => snakeKeys(r)),
      },
    };
    const document: Doc = { exported_at: new Date().toISOString(), kind: 'learner_self_export', ...account, ...record, ...priv };
    // The audit log is readable by staff: it records ONE total for the private categories, never a per-category count (ADR-0017).
    const privateRows = Object.values(priv.private as Record<string, unknown[]>).reduce((n, rows) => n + rows.length, 0);
    const counts = { ...this.counts(record), private_rows: privateRows };
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, { actor: { userId, role: 'learner' }, action: 'academy.learner.self_exported', targetType: 'user', targetId: userId, after: { sections: counts } }),
    );
    return document;
  }

  /**
   * Erasure (ADR-0022, Kenya Data Protection Act, 2019). ONE transaction: delete every ADR-0017 private row, pilot
   * feedback, portfolio and portfolio items; overwrite the learner's access requests; then revoke sessions, delete
   * credentials and anonymise the account (Identity's half). Enrolments, progress, attempts and submissions stay
   * attached to the anonymised id so aggregates stay true. Decision records are the only rows an immutability trigger
   * protects here: it lets a DELETE through only while `frixel.erasure` is on for THIS transaction.
   * Refused (409) for staff accounts, for the caller and for an account that was already erased. A wrong
   * `confirmEmail` is a 400 that never reveals the address.
   */
  async erase(ctx: AuditContext, userId: string, input: { reason: string; confirmEmail: string }): Promise<void> {
    if (userId === ctx.actor.userId) throw AppError.conflict('You cannot erase your own account.');
    const account = await this.identity.getAccount(userId);
    if (!account) throw AppError.notFound('Person not found');
    if (account.roles.some((r) => r === 'admin' || r === 'instructor')) throw AppError.conflict('Staff accounts cannot be erased here.');
    if (isErasedEmail(account.email, userId)) throw AppError.conflict('This person has already been erased.');
    if (!sameEmail(input.confirmEmail, account.email)) throw AppError.validation('The email does not match this person.', { confirm_email: ['does_not_match'] });

    await this.prisma.$transaction(
      async (tx) => {
        await tx.$executeRaw`SELECT set_config('frixel.erasure', 'on', true)`; // transaction-local; gone at COMMIT/ROLLBACK
        const deleted: Record<string, number> = {};
        deleted.decision_records = await tx.$executeRaw`DELETE FROM academy.decision_records WHERE project_id IN (SELECT id FROM academy.learner_projects WHERE user_id = ${userId}::uuid)`;
        deleted.ai_use_disclosures = await tx.$executeRaw`DELETE FROM academy.ai_use_disclosures WHERE project_id IN (SELECT id FROM academy.learner_projects WHERE user_id = ${userId}::uuid)`;
        deleted.journal_entries = await tx.$executeRaw`DELETE FROM academy.journal_entries WHERE user_id = ${userId}::uuid`;
        deleted.focus_blocks = await tx.$executeRaw`DELETE FROM academy.focus_blocks WHERE user_id = ${userId}::uuid`;
        deleted.study_sessions = await tx.$executeRaw`DELETE FROM academy.study_sessions WHERE user_id = ${userId}::uuid`;
        deleted.method_trials = await tx.$executeRaw`DELETE FROM academy.method_trials WHERE user_id = ${userId}::uuid`;
        deleted.review_items = await tx.$executeRaw`DELETE FROM academy.review_items WHERE user_id = ${userId}::uuid`;
        deleted.map_twigs = await tx.$executeRaw`DELETE FROM academy.map_twigs WHERE user_id = ${userId}::uuid`;
        deleted.lesson_notes = await tx.$executeRaw`DELETE FROM academy.lesson_notes WHERE user_id = ${userId}::uuid`;
        deleted.setup_progress = await tx.$executeRaw`DELETE FROM academy.setup_progress WHERE user_id = ${userId}::uuid`;
        deleted.reflection_responses = await tx.$executeRaw`DELETE FROM academy.reflection_responses WHERE user_id = ${userId}::uuid`;
        deleted.learner_profiles = await tx.$executeRaw`DELETE FROM academy.learner_profiles WHERE user_id = ${userId}::uuid`;
        deleted.study_windows = await tx.$executeRaw`DELETE FROM academy.study_windows WHERE user_id = ${userId}::uuid`;
        deleted.learner_preferences = await tx.$executeRaw`DELETE FROM academy.learner_preferences WHERE user_id = ${userId}::uuid`;
        deleted.pilot_feedback = await tx.$executeRaw`DELETE FROM academy.pilot_feedback WHERE user_id = ${userId}::uuid`;
        deleted.portfolio_items = await tx.$executeRaw`DELETE FROM academy.portfolio_items WHERE portfolio_id IN (SELECT id FROM academy.portfolios WHERE user_id = ${userId}::uuid)`;
        deleted.portfolios = await tx.$executeRaw`DELETE FROM academy.portfolios WHERE user_id = ${userId}::uuid`;
        // Access requests are referenced by append-only decision rows, so they are overwritten, not deleted.
        deleted.access_requests_anonymised = await tx.$executeRaw`
          UPDATE academy.access_requests
          SET name = 'Erased', email = ('erased+' || id::text || '@invalid')::citext, motivation = '', ip_hash = 'erased'
          WHERE email = ${account.email}::citext`;
        const identity = await this.identity.eraseAccount(tx, userId);
        // Staff can read the audit log: private categories are summed into one figure, never listed by name (ADR-0017).
        const publicCounts = ['pilot_feedback', 'portfolio_items', 'portfolios', 'access_requests_anonymised'];
        const privateRowsDeleted = Object.entries(deleted).filter(([k]) => !publicCounts.includes(k)).reduce((n, [, v]) => n + v, 0);
        await this.audit.record(tx, {
          ...ctx,
          action: 'platform.dsar.erased',
          targetType: 'user',
          targetId: userId,
          before: { status: account.status },
          after: {
            status: 'disabled',
            private_rows_deleted: privateRowsDeleted,
            pilot_feedback: deleted.pilot_feedback,
            portfolio_items: deleted.portfolio_items,
            portfolios: deleted.portfolios,
            access_requests_anonymised: deleted.access_requests_anonymised,
            sessions_revoked: identity.sessionsRevoked,
            invites_anonymised: identity.invitesAnonymised,
          },
          reason: input.reason,
          reasonRequired: true,
        });
      },
      { timeout: 30_000, maxWait: 10_000 },
    );
  }
}

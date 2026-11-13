import { randomUUID } from 'node:crypto';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { AppConfig } from '../../../core/config/app-config.js';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { clampLimit, decodeCursor, encodeCursor } from '../../../core/pagination/keyset.js';
import { likePrefix } from '../../../core/search/like-prefix.js';
import { InviteAcceptedHooks, InviteAdminService, inviteStatus, type InviteAcceptedEvent, type InviteStatus } from '../../identity/index.js';
import { AuditContext, AuditService, inviteIssuedEmail, maskEmail, OutboxService, requestApprovedEmail, requestRejectedEmail, type EnqueueResult } from '../../platform/index.js';
import { csvRow } from '../domain/access-request.js';
import { LearnerRepository } from '../repositories/learner.repository.js';

export type RequestStatus = 'pending' | 'approved' | 'rejected';

export interface AccessRequestView {
  id: string;
  name: string;
  email: string;
  courseSlug: string | null;
  experienceLevel: string;
  hoursPerWeek: string;
  device: string;
  motivation: string;
  createdAt: string;
  status: RequestStatus;
  decision: null | { decidedAt: string; decidedBy: string; reason: string; courseSlug: string | null; inviteId: string | null };
}

interface RequestRow {
  id: string; name: string; email: string; courseSlug: string | null; experienceLevel: string; hoursPerWeek: string;
  device: string; motivation: string; created_at_iso: string;
  decision: string | null; decided_at_iso: string | null; decidedBy: string | null; decisionReason: string | null;
  decisionCourse: string | null; inviteId: string | null;
}

/** What the admin sees ONCE after creating an invite. The raw token lives only in `link`. */
export interface IssuedInvite {
  id: string;
  email: string;
  expiresAt: Date;
  link: string;
  /** Whether the invite email was queued (ADR-0023). `not_configured`: the admin falls back to Copy link. */
  emailStatus: EnqueueResult;
}

/** The one message `decide` uses when the request row does not exist; the batch mapper relies on it to tell it from a missing course. */
export const REQUEST_NOT_FOUND = 'Access request not found';

export interface BatchDecisionItem {
  id: string;
  outcome: 'approved' | 'rejected' | 'already_decided' | 'not_found' | 'failed';
  invite: IssuedInvite | null;
  requestId: string;
  error: { code: string; message: string } | null;
}

const TS_FORMAT = `YYYY-MM-DD"T"HH24:MI:SS.US"Z"`;

/**
 * Academy onboarding for the admin console (Admin v1 slice 2): access-request decisions and learner
 * invites. Every mutation runs in ONE transaction together with its audit rows, so a change can never
 * commit without its audit trail (ADR-0020). Academy never reads Identity's tables: invites are
 * created and listed through InviteAdminService (Identity's public interface).
 */
@Injectable()
export class OnboardingService implements OnModuleInit {
  private readonly logger = new Logger(OnboardingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly learners: LearnerRepository,
    private readonly invites: InviteAdminService,
    private readonly hooks: InviteAcceptedHooks,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  onModuleInit(): void {
    this.hooks.register((tx, event) => this.applyInviteGrant(tx, event));
  }

  // ---- access requests ----------------------------------------------------

  async listRequests(query: { status?: RequestStatus | 'decided' | 'all'; search?: string; limit?: number; cursor?: string }) {
    const limit = clampLimit(query.limit, 50, 100);
    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    const conditions: Prisma.Sql[] = [];
    if (query.status === 'pending') conditions.push(Prisma.sql`d.id IS NULL`);
    else if (query.status === 'decided') conditions.push(Prisma.sql`d.id IS NOT NULL`);
    else if (query.status === 'approved') conditions.push(Prisma.sql`d.decision = 'approved'`);
    else if (query.status === 'rejected') conditions.push(Prisma.sql`d.decision = 'rejected'`);
    const prefix = likePrefix(query.search);
    // Prefix match on name or email, case-insensitive; the pattern is a bound parameter with LIKE wildcards escaped.
    if (prefix) conditions.push(Prisma.sql`(lower(r.name) LIKE ${prefix} OR lower(r.email::text) LIKE ${prefix})`);
    if (cursor) conditions.push(Prisma.sql`(r.created_at, r.id) < (${cursor.t}::timestamptz, ${cursor.id}::uuid)`);
    const where = conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;

    // Never selects ip_hash (ADR-0017 minimal data).
    const rows = await this.prisma.$queryRaw<RequestRow[]>`
      SELECT r.id::text AS id, r.name, r.email::text AS email, r.course_slug AS "courseSlug",
             r.experience_level AS "experienceLevel", r.hours_per_week AS "hoursPerWeek", r.device, r.motivation,
             to_char(r.created_at AT TIME ZONE 'UTC', ${TS_FORMAT}) AS created_at_iso,
             d.decision, to_char(d.decided_at AT TIME ZONE 'UTC', ${TS_FORMAT}) AS decided_at_iso,
             d.decided_by::text AS "decidedBy", d.reason AS "decisionReason", d.course_slug AS "decisionCourse",
             d.invite_id::text AS "inviteId"
      FROM academy.access_requests r
      LEFT JOIN academy.access_request_decisions d ON d.request_id = r.id
      ${where}
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT ${limit + 1}`;

    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map(toRequestView),
      nextCursor: rows.length > limit && last ? encodeCursor(last.created_at_iso, last.id) : null,
    };
  }

  /** Rows an export may contain: one CSV is capped so it cannot become a bulk dump. */
  static readonly EXPORT_MAX_ROWS = 5000;

  /**
   * CSV of access requests with the same filters as the list (ADR-0022). Emails are MASKED unless `includeEmails`.
   * Never selects ip_hash. The audit row is written BEFORE the file is returned and records the row count, the status
   * filter, whether a search was used (not its text, which can be an address) and `include_emails`.
   */
  async exportCsv(ctx: AuditContext, query: { status?: RequestStatus | 'decided' | 'all'; search?: string; includeEmails: boolean }): Promise<{ csv: string; rows: number }> {
    const conditions: Prisma.Sql[] = [];
    if (query.status === 'pending') conditions.push(Prisma.sql`d.id IS NULL`);
    else if (query.status === 'decided') conditions.push(Prisma.sql`d.id IS NOT NULL`);
    else if (query.status === 'approved') conditions.push(Prisma.sql`d.decision = 'approved'`);
    else if (query.status === 'rejected') conditions.push(Prisma.sql`d.decision = 'rejected'`);
    const prefix = likePrefix(query.search);
    if (prefix) conditions.push(Prisma.sql`(lower(r.name) LIKE ${prefix} OR lower(r.email::text) LIKE ${prefix})`);
    const where = conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;
    const rows = await this.prisma.$queryRaw<{ created_at_iso: string; name: string; email: string; course: string | null; experience_level: string; hours_per_week: string; device: string; motivation: string; decision: string | null; decided_at_iso: string | null }[]>`
      SELECT to_char(r.created_at AT TIME ZONE 'UTC', ${TS_FORMAT}) AS created_at_iso, r.name, r.email::text AS email, r.course_slug AS course,
             r.experience_level, r.hours_per_week, r.device, r.motivation, d.decision,
             to_char(d.decided_at AT TIME ZONE 'UTC', ${TS_FORMAT}) AS decided_at_iso
      FROM academy.access_requests r
      LEFT JOIN academy.access_request_decisions d ON d.request_id = r.id
      ${where}
      ORDER BY r.created_at DESC, r.id DESC
      LIMIT ${OnboardingService.EXPORT_MAX_ROWS}`;
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        ...ctx,
        action: 'academy.requests.exported',
        targetType: 'access_requests',
        after: { row_count: rows.length, status: query.status ?? 'all', search_used: Boolean(prefix), include_emails: query.includeEmails, capped: rows.length === OnboardingService.EXPORT_MAX_ROWS },
      }),
    );
    const header = ['created_at', 'name', 'email', 'course', 'experience_level', 'hours_per_week', 'device', 'motivation', 'status', 'decided_at'];
    const lines = rows.map((r) => csvRow([r.created_at_iso, r.name, query.includeEmails ? r.email : maskEmail(r.email), r.course, r.experience_level, r.hours_per_week, r.device, r.motivation, r.decision ?? 'pending', r.decided_at_iso]));
    return { csv: `${[csvRow(header), ...lines].join('\n')}\n`, rows: rows.length };
  }

  /**
   * Approve or reject. The request row is locked FOR UPDATE, so of two simultaneous approvers exactly
   * one proceeds; the other waits, then finds the decision and gets 409 already_decided. The UNIQUE
   * constraint on request_id is the backstop. Approval creates the invite (carrying the course) in the
   * same transaction; the raw invite link is returned once.
   */
  async decide(
    ctx: AuditContext,
    requestId: string,
    input: { decision: 'approve' | 'reject'; reason: string; courseSlug?: string },
  ): Promise<{ decision: 'approved' | 'rejected'; invite: IssuedInvite | null }> {
    const done = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{ id: string; name: string; email: string; courseSlug: string | null }[]>`
        SELECT id::text AS id, name, email::text AS email, course_slug AS "courseSlug"
        FROM academy.access_requests WHERE id = ${requestId}::uuid FOR UPDATE`;
      const request = locked[0];
      if (!request) throw AppError.notFound(REQUEST_NOT_FOUND);

      const existing = await tx.accessRequestDecision.findUnique({ where: { requestId } });
      if (existing) {
        throw new AppError(409, 'already_decided', 'This request has already been decided', {
          decision: existing.decision,
          decided_at: existing.decidedAt,
        });
      }

      if (input.decision === 'reject') {
        await tx.accessRequestDecision.create({ data: { requestId, decision: 'rejected', decidedBy: ctx.actor.userId, reason: input.reason } });
        await this.audit.record(tx, {
          ...ctx,
          action: 'academy.request.rejected',
          targetType: 'access_request',
          targetId: requestId,
          before: { status: 'pending' },
          after: { status: 'rejected' },
          reason: input.reason,
          reasonRequired: true,
        });
        // Never the staff reason: the rejection email is fixed, polite text.
        await this.outbox.enqueueEmail(tx, { kind: 'request_rejected', dedupeKey: `request_rejected:${requestId}`, to: request.email, build: (c) => requestRejectedEmail({ siteUrl: c.siteUrl, name: request.name }) });
        return { decision: 'rejected' as const, invite: null };
      }

      const courseSlug = input.courseSlug ?? request.courseSlug ?? null;
      const course = courseSlug ? await this.requireCourse(courseSlug, tx) : null;
      const created = await this.invites.create(
        tx,
        { email: request.email, reason: input.reason, extra: { request_id: requestId, course_slug: courseSlug } },
        ctx,
      );
      if (course) await tx.inviteCourseGrant.create({ data: { inviteId: created.id, courseId: course.id, requestId } });
      await tx.accessRequestDecision.create({
        data: { requestId, decision: 'approved', decidedBy: ctx.actor.userId, reason: input.reason, courseSlug, inviteId: created.id },
      });
      await this.audit.record(tx, {
        ...ctx,
        action: 'academy.request.approved',
        targetType: 'access_request',
        targetId: requestId,
        before: { status: 'pending' },
        after: { status: 'approved', course_slug: courseSlug, invite_id: created.id },
        reason: input.reason,
        reasonRequired: true,
      });
      const emailStatus = await this.outbox.enqueueEmail(tx, {
        kind: 'request_approved',
        dedupeKey: `request_approved:${created.id}`,
        to: request.email,
        build: (c) => requestApprovedEmail({ siteUrl: c.siteUrl, name: request.name, courseName: courseName(course?.slug), link: this.inviteLink(created.token), expiresAt: created.expiresAt }),
      });
      return { decision: 'approved' as const, invite: this.issued(created, emailStatus) };
    });
    this.outbox.kick();
    return done;
  }

  // ---- invites --------------------------------------------------------------

  async createInvite(ctx: AuditContext, input: { email: string; courseSlug?: string; reason: string }): Promise<IssuedInvite> {
    const issued = await this.prisma.$transaction(async (tx) => {
      const course = input.courseSlug ? await this.requireCourse(input.courseSlug, tx) : null;
      const created = await this.invites.create(
        tx,
        { email: input.email, reason: input.reason, extra: { course_slug: input.courseSlug ?? null } },
        ctx,
      );
      if (course) await tx.inviteCourseGrant.create({ data: { inviteId: created.id, courseId: course.id } });
      return this.issued(created, await this.mailInvite(tx, created, courseName(course?.slug)));
    });
    this.outbox.kick();
    return issued;
  }

  async revokeInvite(ctx: AuditContext, inviteId: string, reason: string): Promise<void> {
    await this.prisma.$transaction((tx) => this.invites.revoke(tx, inviteId, reason, ctx));
  }

  /** New link for the same person and course. The old invite is revoked if it is still open. */
  async reissueInvite(ctx: AuditContext, inviteId: string, reason: string, now = new Date()): Promise<IssuedInvite> {
    const issued = await this.prisma.$transaction(async (tx) => {
      const old = await this.invites.get(inviteId, tx);
      if (!old) throw AppError.notFound('Invite not found');
      const status = inviteStatus(old, now);
      if (status === 'used') throw AppError.conflict('This invite was already accepted; there is nothing to reissue.');
      if (old.role !== 'learner') throw AppError.conflict('Only learner invites can be reissued here.');

      if (status === 'open') await this.invites.revoke(tx, inviteId, reason, ctx, now);
      const grant = await tx.inviteCourseGrant.findUnique({ where: { inviteId }, include: { course: { select: { slug: true } } } });
      const created = await this.invites.create(
        tx,
        { email: old.email, reason, extra: { reissued_from: inviteId, course_slug: grant?.course.slug ?? null } },
        ctx,
        now,
      );
      if (grant) await tx.inviteCourseGrant.create({ data: { inviteId: created.id, courseId: grant.courseId, requestId: grant.requestId } });
      await this.audit.record(tx, {
        ...ctx,
        action: 'identity.invite.reissued',
        targetType: 'invite',
        targetId: created.id,
        before: { invite_id: inviteId, status },
        after: { invite_id: created.id, email: old.email, expires_at: created.expiresAt },
        reason,
        reasonRequired: true,
      });
      return this.issued(created, await this.mailInvite(tx, created, courseName(grant?.course.slug)));
    });
    this.outbox.kick();
    return issued;
  }

  async listInvites(filter: InviteStatus | 'all' = 'all', now = new Date()) {
    const all = await this.invites.list(now);
    const items = filter === 'all' ? all : all.filter((i) => i.status === filter);
    const grants = await this.prisma.inviteCourseGrant.findMany({
      where: { inviteId: { in: items.map((i) => i.id) } },
      include: { course: { select: { slug: true } } },
    });
    const courseOf = new Map(grants.map((g) => [g.inviteId, g.course.slug]));
    // The raw token and its hash are never part of this view.
    return items.map((i) => ({ ...i, courseSlug: courseOf.get(i.id) ?? null }));
  }

  /**
   * Returns the applicant's full email. The audit row is written in the same transaction and the address is
   * returned only after that transaction commits, so no reveal can happen without its record (ADR-0021).
   * The row stores the target id only, never the address.
   */
  async revealRequestEmail(ctx: AuditContext, requestId: string): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ email: string }[]>`SELECT email::text AS email FROM academy.access_requests WHERE id = ${requestId}::uuid`;
      if (!rows[0]) throw AppError.notFound('Access request not found');
      await this.audit.record(tx, { ...ctx, action: 'academy.request.email_revealed', targetType: 'access_request', targetId: requestId });
      return rows[0].email;
    });
  }

  /**
   * Decide many requests. Each id goes through the SAME single-decision path (`decide`: its own transaction,
   * row lock, one decision, invite, audit row), one after another, so partial success is normal and two
   * overlapping batches still yield exactly one decision and one invite per request. Every item gets its own
   * audit request id. Nothing is thrown for a single item: its outcome says what happened.
   */
  async decideBatch(
    ctx: AuditContext,
    input: { ids: readonly string[]; decision: 'approve' | 'reject'; reason?: string },
  ): Promise<BatchDecisionItem[]> {
    const results: BatchDecisionItem[] = [];
    for (const id of input.ids) {
      const itemCtx: AuditContext = { ...ctx, requestId: randomUUID() };
      const requestId = itemCtx.requestId!;
      try {
        const done = await this.decide(itemCtx, id, { decision: input.decision, reason: input.reason ?? 'Approved in batch' });
        results.push({ id, outcome: done.decision, invite: done.invite, requestId, error: null });
      } catch (error) {
        if (error instanceof AppError && error.code === 'already_decided') results.push({ id, outcome: 'already_decided', invite: null, requestId, error: null });
        else if (error instanceof AppError && error.code === 'not_found' && error.message === REQUEST_NOT_FOUND) results.push({ id, outcome: 'not_found', invite: null, requestId, error: null });
        else if (error instanceof AppError) results.push({ id, outcome: 'failed', invite: null, requestId, error: { code: error.code, message: error.message } });
        else {
          this.logger.error(`batch decision failed for ${id} (${requestId}): ${error instanceof Error ? error.message : 'unknown error'}`);
          results.push({ id, outcome: 'failed', invite: null, requestId, error: { code: 'internal', message: 'This request could not be decided. Try it again on its own.' } });
        }
      }
    }
    return results;
  }

  /** Applicants whose name or email starts with the prefix (command palette). Uses the lower() prefix indexes. */
  async searchRequests(search: string, limit: number): Promise<{ id: string; name: string; email: string }[]> {
    const prefix = likePrefix(search);
    if (!prefix) return [];
    return this.prisma.$queryRaw<{ id: string; name: string; email: string }[]>`
      SELECT id::text AS id, name, email::text AS email
      FROM academy.access_requests
      WHERE lower(name) LIKE ${prefix} OR lower(email::text) LIKE ${prefix}
      ORDER BY created_at DESC, id DESC
      LIMIT ${limit}`;
  }

  /** Applicant names for audit labels. Names only; never the email. Unknown ids are simply absent. */
  async requestLabels(ids: readonly string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.$queryRaw<{ id: string; name: string }[]>`SELECT id::text AS id, name FROM academy.access_requests WHERE id = ANY(${[...ids]}::uuid[])`;
    return new Map(rows.map((r) => [r.id, r.name]));
  }

  /** Courses an invite can carry (slug and status only). */
  listCourses() {
    return this.prisma.course.findMany({ orderBy: { slug: 'asc' }, select: { slug: true, status: true } });
  }

  // ---- queue counts ---------------------------------------------------------

  async expiringInvitesCount(hours = 24): Promise<number> {
    return this.invites.countExpiringWithin(hours);
  }

  // ---- Identity hook: runs inside the transaction that accepts an invite ----------

  private async applyInviteGrant(tx: DbClient, event: InviteAcceptedEvent): Promise<void> {
    const grant = await tx.inviteCourseGrant.findUnique({ where: { inviteId: event.inviteId }, include: { course: { select: { slug: true } } } });
    if (!grant) return;
    // Claim atomically so a retry can never grant twice.
    if ((await tx.inviteCourseGrant.updateMany({ where: { inviteId: event.inviteId, appliedAt: null }, data: { appliedAt: new Date() } })).count !== 1) return;
    await this.learners.grant(grant.courseId, event.userId, `invite:${event.inviteId}`, tx, 'invite_grant');
    await this.audit.record(tx, {
      actor: null,
      action: 'academy.access.granted',
      targetType: 'user',
      targetId: event.userId,
      after: { course_slug: grant.course.slug, via: 'invite', invite_id: event.inviteId },
      reason: 'System: invite accepted',
    });
  }

  // ---- helpers ----------------------------------------------------------------

  private async requireCourse(slug: string, db: DbClient) {
    const course = await this.learners.findCourseBySlug(slug, db);
    if (!course) throw AppError.notFound(`No course "${slug}"`);
    return course;
  }

  private inviteLink(token: string): string {
    return `${this.config.inviteBaseUrl}/invite/${token}`;
  }

  /** Queues the invite email in the caller's transaction. A new invite id means a reissue sends a new email. */
  private mailInvite(tx: DbClient, created: { id: string; token: string; email: string; expiresAt: Date }, courseName: string | null): Promise<EnqueueResult> {
    return this.outbox.enqueueEmail(tx, {
      kind: 'invite_issued',
      dedupeKey: `invite_issued:${created.id}`,
      to: created.email,
      build: (c) => inviteIssuedEmail({ siteUrl: c.siteUrl, courseName, link: this.inviteLink(created.token), expiresAt: created.expiresAt }),
    });
  }

  private issued(created: { id: string; token: string; email: string; expiresAt: Date }, emailStatus: EnqueueResult): IssuedInvite {
    return { id: created.id, email: created.email, expiresAt: created.expiresAt, link: this.inviteLink(created.token), emailStatus };
  }
}

/** "prompt-engineering" -> "Prompt engineering". Course titles live on versions; the slug is enough for an email line. */
function courseName(slug: string | null | undefined): string | null {
  if (!slug) return null;
  const words = slug.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function toRequestView(r: RequestRow): AccessRequestView {
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    courseSlug: r.courseSlug,
    experienceLevel: r.experienceLevel,
    hoursPerWeek: r.hoursPerWeek,
    device: r.device,
    motivation: r.motivation,
    createdAt: r.created_at_iso,
    status: r.decision === 'approved' ? 'approved' : r.decision === 'rejected' ? 'rejected' : 'pending',
    decision: r.decision
      ? { decidedAt: r.decided_at_iso!, decidedBy: r.decidedBy!, reason: r.decisionReason!, courseSlug: r.decisionCourse, inviteId: r.inviteId }
      : null,
  };
}

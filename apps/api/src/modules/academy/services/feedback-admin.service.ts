import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { decodeCursor, encodeCursor } from '../../../core/pagination/keyset.js';
import { IdentityService } from '../../identity/index.js';
import { AuditContext, AuditService, maskEmail } from '../../platform/index.js';

export const FEEDBACK_STATUSES = ['new', 'planned', 'done', 'wont_do'] as const;
export type FeedbackStatus = (typeof FEEDBACK_STATUSES)[number];

export interface FeedbackItemView {
  id: string;
  created_at: string;
  page: string;
  text: string;
  status: FeedbackStatus;
  staff_note: string;
  triaged_at: string | null;
  learner: { user_id: string; display_name: string; email_masked: string };
}

interface Row {
  id: string;
  user_id: string;
  created_iso: string;
  page: string;
  text: string;
  status: FeedbackStatus;
  staff_note: string;
  triaged_iso: string | null;
}

/**
 * Pilot feedback inbox for admins (ADR-0022 slice C). The learner wrote the text to the Academy team on purpose
 * (it is not one of the ADR-0017 private categories); it is shown with a masked email and never logged or audited:
 * audit rows carry the status change and the LENGTH of the staff note only.
 */
@Injectable()
export class FeedbackAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly identity: IdentityService,
    private readonly audit: AuditService,
  ) {}

  async list(opts: { status: FeedbackStatus | 'all'; limit: number; cursor?: string }): Promise<{ items: FeedbackItemView[]; nextCursor: string | null }> {
    const cursor = opts.cursor ? decodeCursor(opts.cursor) : null;
    const rows = await this.prisma.$queryRaw<Row[]>`
      SELECT f.id::text, f.user_id::text, to_char(f.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_iso,
             f.page, f.text, f.status, f.staff_note,
             to_char(f.triaged_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS triaged_iso
      FROM academy.pilot_feedback f
      WHERE (${opts.status}::text = 'all' OR f.status = ${opts.status})
        AND (${cursor?.t ?? null}::timestamptz IS NULL OR (f.created_at, f.id) < (${cursor?.t ?? null}::timestamptz, ${cursor?.id ?? null}::uuid))
      ORDER BY f.created_at DESC, f.id DESC
      LIMIT ${opts.limit + 1}`;
    const page = rows.slice(0, opts.limit);
    const people = await this.identity.getUserSummaries(page.map((r) => r.user_id));
    const last = page[page.length - 1];
    return { items: page.map((r) => this.view(r, people)), nextCursor: rows.length > opts.limit && last ? encodeCursor(last.created_iso, last.id) : null };
  }

  /** Sets the status and, when `note` is given (even empty), replaces the staff note. Row-locked so two admins do not interleave. */
  async triage(ctx: AuditContext, id: string, input: { status: FeedbackStatus; note?: string }): Promise<FeedbackItemView> {
    const note = input.note?.trim();
    await this.prisma.$transaction(async (tx) => {
      const [current] = await tx.$queryRaw<{ status: string; staff_note: string }[]>`SELECT status, staff_note FROM academy.pilot_feedback WHERE id = ${id}::uuid FOR UPDATE`;
      if (!current) throw AppError.notFound('Feedback not found');
      await tx.pilotFeedback.update({
        where: { id },
        data: { status: input.status, ...(note !== undefined ? { staffNote: note } : {}), triagedBy: ctx.actor.userId, triagedAt: new Date() },
      });
      await this.audit.record(tx, {
        ...ctx,
        action: 'academy.feedback.triaged',
        targetType: 'feedback',
        targetId: id,
        before: { status: current.status, note_length: current.staff_note.length },
        after: { status: input.status, note_length: note !== undefined ? note.length : current.staff_note.length },
      });
    });
    const [row] = await this.prisma.$queryRaw<Row[]>`
      SELECT f.id::text, f.user_id::text, to_char(f.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_iso,
             f.page, f.text, f.status, f.staff_note,
             to_char(f.triaged_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS triaged_iso
      FROM academy.pilot_feedback f WHERE f.id = ${id}::uuid`;
    const people = await this.identity.getUserSummaries([row!.user_id]);
    return this.view(row!, people);
  }

  private view(r: Row, people: Awaited<ReturnType<IdentityService['getUserSummaries']>>): FeedbackItemView {
    const p = people.get(r.user_id);
    return {
      id: r.id,
      created_at: r.created_iso,
      page: r.page,
      text: r.text,
      status: r.status,
      staff_note: r.staff_note,
      triaged_at: r.triaged_iso,
      learner: { user_id: r.user_id, display_name: p?.displayName ?? 'Unknown learner', email_masked: p ? maskEmail(p.email) : '' },
    };
  }
}

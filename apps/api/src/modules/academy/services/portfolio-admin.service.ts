import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../../core/config/app-config.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { decodeCursor, encodeCursor } from '../../../core/pagination/keyset.js';
import { IdentityService } from '../../identity/index.js';
import { AuditContext, AuditService, maskEmail } from '../../platform/index.js';

export type PortfolioState = 'public' | 'hidden' | 'all';

export interface PortfolioRowView {
  id: string;
  slug: string;
  headline: string;
  item_count: number;
  consented_at: string | null;
  hidden_at: string | null;
  hidden_reason: string | null;
  public_url: string;
  learner: { user_id: string; display_name: string; email_masked: string };
}

interface Row {
  id: string;
  user_id: string;
  slug: string;
  headline: string;
  item_count: number;
  consented_at: Date | null;
  hidden_at: Date | null;
  hidden_reason: string | null;
  created_iso: string;
}

/**
 * Public portfolio moderation (ADR-0022 slice C). Lists only portfolios that are public or hidden: a private one is
 * never shown to staff. Hiding is reversible, needs a reason, is audited, and never edits what the learner consented to.
 */
@Injectable()
export class PortfolioAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly identity: IdentityService,
    private readonly audit: AuditService,
    private readonly config: AppConfig,
  ) {}

  async list(opts: { state: PortfolioState; limit: number; cursor?: string }): Promise<{ items: PortfolioRowView[]; nextCursor: string | null }> {
    const cursor = opts.cursor ? decodeCursor(opts.cursor) : null;
    const rows = await this.prisma.$queryRaw<Row[]>`
      SELECT p.id::text, p.user_id::text, p.slug, p.headline,
             (SELECT count(*)::int FROM academy.portfolio_items i WHERE i.portfolio_id = p.id) AS item_count,
             p.consented_at, p.hidden_at, p.hidden_reason,
             to_char(p.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_iso
      FROM academy.portfolios p
      WHERE (
          (${opts.state}::text IN ('public', 'all') AND p.is_public AND p.revoked_at IS NULL AND p.hidden_at IS NULL)
          OR (${opts.state}::text IN ('hidden', 'all') AND p.hidden_at IS NOT NULL)
        )
        AND (${cursor?.t ?? null}::timestamptz IS NULL OR (p.created_at, p.id) < (${cursor?.t ?? null}::timestamptz, ${cursor?.id ?? null}::uuid))
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT ${opts.limit + 1}`;
    const page = rows.slice(0, opts.limit);
    const people = await this.identity.getUserSummaries(page.map((r) => r.user_id));
    const last = page[page.length - 1];
    return {
      items: page.map((r) => {
        const p = people.get(r.user_id);
        return {
          id: r.id,
          slug: r.slug,
          headline: r.headline,
          item_count: r.item_count,
          consented_at: r.consented_at?.toISOString() ?? null,
          hidden_at: r.hidden_at?.toISOString() ?? null,
          hidden_reason: r.hidden_reason,
          public_url: `${this.config.inviteBaseUrl}/academy/p/${r.slug}`,
          learner: { user_id: r.user_id, display_name: p?.displayName ?? 'Unknown learner', email_masked: p ? maskEmail(p.email) : '' },
        };
      }),
      nextCursor: rows.length > opts.limit && last ? encodeCursor(last.created_iso, last.id) : null,
    };
  }

  /** Public and not already hidden -> hidden. 404 for an unknown id, 409 otherwise. */
  async hide(ctx: AuditContext, id: string, reason: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const [p] = await tx.$queryRaw<{ is_public: boolean; revoked_at: Date | null; hidden_at: Date | null }[]>`SELECT is_public, revoked_at, hidden_at FROM academy.portfolios WHERE id = ${id}::uuid FOR UPDATE`;
      if (!p) throw AppError.notFound('Portfolio not found');
      if (!p.is_public || p.revoked_at || p.hidden_at) throw AppError.conflict('Only a public portfolio can be hidden.');
      await tx.portfolio.update({ where: { id }, data: { hiddenAt: new Date(), hiddenReason: reason.trim(), hiddenBy: ctx.actor.userId } });
      await this.audit.record(tx, { ...ctx, action: 'academy.portfolio.hidden', targetType: 'portfolio', targetId: id, before: { state: 'public' }, after: { state: 'hidden' }, reason, reasonRequired: true });
    });
  }

  /** Hidden -> visible again (if the learner still consents). 404 unknown, 409 when not hidden. */
  async unhide(ctx: AuditContext, id: string, reason: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const [p] = await tx.$queryRaw<{ hidden_at: Date | null }[]>`SELECT hidden_at FROM academy.portfolios WHERE id = ${id}::uuid FOR UPDATE`;
      if (!p) throw AppError.notFound('Portfolio not found');
      if (!p.hidden_at) throw AppError.conflict('This portfolio is not hidden.');
      await tx.portfolio.update({ where: { id }, data: { hiddenAt: null, hiddenReason: null, hiddenBy: null } });
      await this.audit.record(tx, { ...ctx, action: 'academy.portfolio.unhidden', targetType: 'portfolio', targetId: id, before: { state: 'hidden' }, after: { state: 'public' }, reason, reasonRequired: true });
    });
  }
}

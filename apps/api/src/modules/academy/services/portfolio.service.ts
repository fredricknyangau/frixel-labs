import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { STAGES } from '../domain/capstone.js';

export type ItemKind = 'capstone_project' | 'decision_record' | 'milestone_review';
export interface PortfolioInput { slug: string; headline: string; items: { kind: ItemKind; refId: string }[] }
const isUnique = (e: unknown) => typeof e === 'object' && e !== null && (e as { code?: string }).code === 'P2002';

/**
 * Portfolios (G9, ADR-0017 §3). Private until the learner consents; shows ONLY the items they picked;
 * nothing from identity (no email, no name) is ever included. Revocation is immediate.
 */
@Injectable()
export class PortfolioService {
  constructor(private readonly prisma: PrismaService) {}

  async mine(userId: string) {
    const p = await this.prisma.portfolio.findUnique({ where: { userId }, include: { items: { orderBy: { position: 'asc' } } } });
    const choices = await this.choices(userId);
    return { portfolio: p && this.ownerView(p), choices };
  }

  async save(userId: string, input: PortfolioInput) {
    await this.assertOwned(userId, input.items);
    const seen = new Set(input.items.map((i) => `${i.kind}|${i.refId}`));
    if (seen.size !== input.items.length) throw AppError.validation('An item is listed twice', { items: ['duplicate'] });
    try {
      await this.prisma.$transaction(async (tx) => {
        const p = await tx.portfolio.upsert({ where: { userId }, create: { userId, slug: input.slug, headline: input.headline.trim() }, update: { slug: input.slug, headline: input.headline.trim() } });
        await tx.portfolioItem.deleteMany({ where: { portfolioId: p.id } });
        if (input.items.length > 0) await tx.portfolioItem.createMany({ data: input.items.map((it, position) => ({ portfolioId: p.id, kind: it.kind, refId: it.refId, position })) });
      });
    } catch (e) {
      if (isUnique(e)) throw AppError.conflict('That address is already taken. Choose another.');
      throw e;
    }
    return this.mine(userId);
  }

  /** Explicit consent. Requires a saved portfolio with at least one item; `confirm` must be literally true. */
  async consent(userId: string) {
    const p = await this.prisma.portfolio.findUnique({ where: { userId }, include: { items: true } });
    if (!p) throw AppError.notFound('Save your portfolio first');
    if (p.items.length === 0) throw AppError.conflict('Choose at least one item to share');
    if (!p.isPublic) await this.prisma.portfolio.update({ where: { userId }, data: { isPublic: true, consentedAt: new Date(), revokedAt: null } });
    return this.mine(userId);
  }

  async revoke(userId: string) {
    const p = await this.prisma.portfolio.findUnique({ where: { userId } });
    if (!p) throw AppError.notFound('No portfolio');
    if (p.isPublic) await this.prisma.portfolio.update({ where: { userId }, data: { isPublic: false, revokedAt: new Date() } });
    return this.mine(userId);
  }

  /** Public page data. Missing, private and revoked portfolios are indistinguishable: 404. */
  async publicView(slug: string) {
    const p = await this.prisma.portfolio.findFirst({ where: { slug, isPublic: true, revokedAt: null, hiddenAt: null }, include: { items: { orderBy: { position: 'asc' } } } });
    if (!p) throw AppError.notFound('Portfolio not found');
    const items = [];
    for (const it of p.items) {
      // Re-check ownership at read time: an item is shown only if it still belongs to the portfolio owner.
      if (it.kind === 'capstone_project') {
        const proj = await this.prisma.learnerProject.findFirst({ where: { id: it.refId, userId: p.userId }, include: { milestones: { orderBy: { stage: 'asc' } }, definition: true } });
        if (proj) items.push({ kind: it.kind, title: proj.title, summary: proj.summary, brief: proj.definition.title, stages: proj.milestones.map((m) => ({ stage: m.stage, title: STAGES[m.stage - 1]!.title, status: m.status })) });
      } else if (it.kind === 'decision_record') {
        const rec = await this.prisma.decisionRecord.findFirst({ where: { recordKey: it.refId, project: { userId: p.userId } }, orderBy: { version: 'desc' } });
        if (rec) items.push({ kind: it.kind, title: rec.title, context: rec.context, options: rec.options, decision: rec.decision, consequences: rec.consequences, version: rec.version });
      } else {
        const rev = await this.prisma.review.findFirst({ where: { id: it.refId, submission: { milestone: { project: { userId: p.userId } } } }, include: { submission: { include: { milestone: true } } } });
        if (rev) items.push({ kind: it.kind, stage: rev.submission.milestone.stage, stageTitle: STAGES[rev.submission.milestone.stage - 1]!.title, decision: rev.decision, scores: rev.scores, label: 'reviewed by Frixel Academy (pilot)' });
        // reviewer name and written feedback are NOT published
      }
    }
    return { slug: p.slug, headline: p.headline, items };
  }

  // ----- helpers ---------------------------------------------------------------
  private ownerView(p: { slug: string; headline: string; isPublic: boolean; consentedAt: Date | null; revokedAt: Date | null; hiddenAt: Date | null; hiddenReason: string | null; items: { kind: string; refId: string }[] }) {
    // `hidden`: the owner may always see that staff hid the page and why (ADR-0022); the public sees only a 404.
    return { hidden: p.hiddenAt ? { reason: p.hiddenReason ?? '', at: p.hiddenAt.toISOString() } : null, slug: p.slug, headline: p.headline, isPublic: p.isPublic, consentedAt: p.consentedAt?.toISOString() ?? null, revokedAt: p.revokedAt?.toISOString() ?? null, items: p.items.map((i) => ({ kind: i.kind, refId: i.refId })) };
  }

  /** Everything the learner could choose to share (their own items only). */
  private async choices(userId: string) {
    const [projects, records, reviews] = await Promise.all([
      this.prisma.learnerProject.findMany({ where: { userId }, select: { id: true, title: true } }),
      this.prisma.decisionRecord.findMany({ where: { project: { userId } }, orderBy: { version: 'desc' }, select: { recordKey: true, title: true, version: true } }),
      this.prisma.review.findMany({ where: { submission: { milestone: { project: { userId } } } }, select: { id: true, decision: true, submission: { select: { milestone: { select: { stage: true } } } } } }),
    ]);
    const latest = new Map<string, { recordKey: string; title: string }>();
    for (const r of records) if (!latest.has(r.recordKey)) latest.set(r.recordKey, r);
    return {
      capstoneProjects: projects.map((p) => ({ refId: p.id, title: p.title })),
      decisionRecords: [...latest.values()].map((r) => ({ refId: r.recordKey, title: r.title })),
      milestoneReviews: reviews.map((r) => ({ refId: r.id, title: `Stage ${r.submission.milestone.stage}: ${STAGES[r.submission.milestone.stage - 1]!.title} (${r.decision})` })),
    };
  }

  private async assertOwned(userId: string, items: { kind: ItemKind; refId: string }[]) {
    const c = await this.choices(userId);
    const ok = {
      capstone_project: new Set(c.capstoneProjects.map((x) => x.refId)),
      decision_record: new Set(c.decisionRecords.map((x) => x.refId)),
      milestone_review: new Set(c.milestoneReviews.map((x) => x.refId)),
    };
    for (const it of items) if (!ok[it.kind].has(it.refId)) throw AppError.notFound('Item not found'); // someone else's id looks the same as a missing one
  }
}

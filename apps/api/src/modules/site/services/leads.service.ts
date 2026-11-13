import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { AppConfig } from '../../../core/config/app-config.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { clampLimit, decodeCursor, encodeCursor } from '../../../core/pagination/keyset.js';
import { hashIp, windowBucket } from '../../../core/privacy/ip-hash.js';
import { likePrefix } from '../../../core/search/like-prefix.js';
import { Prisma } from '../../../generated/prisma/client.js';
import { AuditContext, AuditService, leadReceivedEmail, OutboxService, OutboxWorker, staffNewLeadText } from '../../platform/index.js';
import { LEAD_IP_LIMIT, LEAD_PURGE_EVERY_MS, leadRetentionCutoff, type LeadStage, type LeadStatus } from '../domain/lead.js';

export interface LeadInput {
  name: string; email: string; organisation?: string; building: string; stage: LeadStage; need: string; context?: string;
  consent: boolean; website?: string; // honeypot
}

export interface LeadListItem {
  id: string; name: string; email: string; organisation: string | null; stage: string; context: string | null; status: string; createdAt: string;
}
export interface LeadDetail extends LeadListItem {
  building: string; need: string; staffNote: string; updatedAt: string;
}

const TS = `YYYY-MM-DD"T"HH24:MI:SS.US"Z"`;

/**
 * Company-site leads (ADR-0023). The public side always answers the same way (202) for a new lead, a duplicate and the
 * honeypot, so the form cannot reveal who has written. Admin methods audit every write without the message text.
 */
@Injectable()
export class LeadsService implements OnModuleInit {
  private readonly logger = new Logger(LeadsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly outbox: OutboxService,
    private readonly worker: OutboxWorker,
    private readonly audit: AuditService,
  ) {}

  onModuleInit(): void {
    // The outbox poller runs this daily; Platform never imports Site (ADR-0020).
    this.worker.registerTask({ name: 'site_leads_purge', everyMs: LEAD_PURGE_EVERY_MS, run: async (now) => void (await this.purgeExpired(now)) });
  }

  // ---- public -------------------------------------------------------------

  async submit(input: LeadInput, ip: string): Promise<{ accepted: true }> {
    if (!input.consent) throw AppError.validation('Please tick the consent box', { consent: ['required'] });
    if (input.website && input.website.trim() !== '') return { accepted: true }; // honeypot: pretend success, store nothing
    const now = new Date();
    const ipHash = hashIp(ip, this.config.accessRequestIpSalt);
    const recent = await this.prisma.lead.count({ where: { ipHash, createdAt: { gte: new Date(now.getTime() - LEAD_IP_LIMIT.windowMs) } } });
    if (recent >= LEAD_IP_LIMIT.max) throw new AppError(429, 'rate_limited', 'Too many messages. Please try again later.', undefined, { 'Retry-After': '3600' });

    const name = input.name.trim();
    const email = input.email.trim();
    const organisation = input.organisation?.trim() || null;
    const building = input.building.trim();
    const need = input.need.trim();
    const bucket = windowBucket(now);
    const isNew = await this.prisma.$transaction(async (tx) => {
      // `count` is the number of rows inserted: 0 means the unique (email, bucket, md5(message)) index absorbed a duplicate.
      const { count } = await tx.lead.createMany({
        data: [{ name, email, organisation, building, stage: input.stage, need, context: input.context ?? null, consentAt: now, ipHash, windowBucket: bucket }],
        skipDuplicates: true,
      });
      if (count !== 1) return false;
      const row = await tx.lead.findFirstOrThrow({ where: { email, windowBucket: bucket, building, need }, select: { id: true } });
      await this.outbox.enqueueEmail(tx, { kind: 'lead_received', dedupeKey: `lead_received:${row.id}`, to: email, build: (c) => leadReceivedEmail({ siteUrl: c.siteUrl, name }) });
      await this.outbox.enqueueTelegram(tx, {
        kind: 'staff_new_lead',
        dedupeKey: `staff_new_lead:${row.id}`,
        text: (c) => staffNewLeadText({ name, organisation, stage: input.stage, adminUrl: c.adminUrl, leadId: row.id }),
      });
      return true;
    });
    if (isNew) this.outbox.kick();
    return { accepted: true };
  }

  // ---- admin --------------------------------------------------------------

  async list(query: { status?: LeadStatus | 'all'; search?: string; limit?: number; cursor?: string }): Promise<{ items: LeadListItem[]; nextCursor: string | null }> {
    const limit = clampLimit(query.limit, 50, 100);
    const cursor = query.cursor ? decodeCursor(query.cursor) : null;
    const conditions: Prisma.Sql[] = [];
    if (query.status && query.status !== 'all') conditions.push(Prisma.sql`status = ${query.status}`);
    const prefix = likePrefix(query.search);
    if (prefix) conditions.push(Prisma.sql`(lower(name) LIKE ${prefix} OR lower(email::text) LIKE ${prefix} OR lower(coalesce(organisation, '')) LIKE ${prefix})`);
    if (cursor) conditions.push(Prisma.sql`(created_at, id) < (${cursor.t}::timestamptz, ${cursor.id}::uuid)`);
    const where = conditions.length > 0 ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;
    // Never selects ip_hash, building, need or staff_note: the list is a summary.
    const rows = await this.prisma.$queryRaw<(Omit<LeadListItem, 'createdAt'> & { created_at_iso: string })[]>`
      SELECT id::text AS id, name, email::text AS email, organisation, stage, context, status,
             to_char(created_at AT TIME ZONE 'UTC', ${TS}) AS created_at_iso
      FROM site.leads
      ${where}
      ORDER BY created_at DESC, id DESC
      LIMIT ${limit + 1}`;
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map(({ created_at_iso, ...rest }) => ({ ...rest, createdAt: created_at_iso })),
      nextCursor: rows.length > limit && last ? encodeCursor(last.created_at_iso, last.id) : null,
    };
  }

  async counts(): Promise<Record<LeadStatus, number>> {
    const rows = await this.prisma.lead.groupBy({ by: ['status'], _count: { _all: true } });
    const out: Record<LeadStatus, number> = { new: 0, contacted: 0, closed: 0 };
    for (const r of rows) if (r.status in out) out[r.status as LeadStatus] = r._count._all;
    return out;
  }

  async newCount(): Promise<number> {
    return this.prisma.lead.count({ where: { status: 'new' } });
  }

  async get(id: string): Promise<LeadDetail> {
    const rows = await this.prisma.$queryRaw<(Omit<LeadDetail, 'createdAt' | 'updatedAt'> & { created_at_iso: string; updated_at_iso: string })[]>`
      SELECT id::text AS id, name, email::text AS email, organisation, building, stage, need, context, status, staff_note AS "staffNote",
             to_char(created_at AT TIME ZONE 'UTC', ${TS}) AS created_at_iso, to_char(updated_at AT TIME ZONE 'UTC', ${TS}) AS updated_at_iso
      FROM site.leads WHERE id = ${id}::uuid`;
    const r = rows[0];
    if (!r) throw AppError.notFound('Lead not found');
    const { created_at_iso, updated_at_iso, ...rest } = r;
    return { ...rest, createdAt: created_at_iso, updatedAt: updated_at_iso };
  }

  /** Records the status and an optional note. The audit row holds the new status and the note's length, never its text. */
  async setStatus(ctx: AuditContext, id: string, input: { status: LeadStatus; note?: string }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const before = await tx.lead.findUnique({ where: { id }, select: { status: true } });
      if (!before) throw AppError.notFound('Lead not found');
      await tx.lead.update({ where: { id }, data: { status: input.status, ...(input.note !== undefined ? { staffNote: input.note } : {}), updatedAt: new Date() } });
      await this.audit.record(tx, {
        ...ctx,
        action: 'site.lead.status_changed',
        targetType: 'lead',
        targetId: id,
        before: { status: before.status },
        after: { status: input.status, note_changed: input.note !== undefined },
      });
    });
  }

  /** The full address, returned only after the audit row is written in the same transaction. The row stores the id only. */
  async revealEmail(ctx: AuditContext, id: string): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ email: string }[]>`SELECT email::text AS email FROM site.leads WHERE id = ${id}::uuid`;
      if (!rows[0]) throw AppError.notFound('Lead not found');
      await this.audit.record(tx, { ...ctx, action: 'site.lead.email_revealed', targetType: 'lead', targetId: id });
      return rows[0].email;
    });
  }

  /** Deletion request under the Data Protection Act, 2019. Audited with the reason and no content. */
  async remove(ctx: AuditContext, id: string, reason: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const found = await tx.lead.findUnique({ where: { id }, select: { id: true } });
      if (!found) throw AppError.notFound('Lead not found');
      await tx.lead.delete({ where: { id } });
      await this.audit.record(tx, { ...ctx, action: 'site.lead.deleted', targetType: 'lead', targetId: id, reason, reasonRequired: true });
    });
  }

  /** Retention: leads are deleted 12 months after their last update. Returns the number deleted. */
  async purgeExpired(now = new Date()): Promise<number> {
    const deleted = await this.prisma.lead.deleteMany({ where: { updatedAt: { lt: leadRetentionCutoff(now) } } });
    if (deleted.count > 0) this.logger.log(`retention: deleted ${deleted.count} lead(s) older than 12 months`);
    return deleted.count;
  }
}

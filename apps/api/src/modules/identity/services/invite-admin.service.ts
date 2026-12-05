import { Injectable } from '@nestjs/common';
import { DbClient } from '../../../core/database/db-client.js';
import { AppError } from '../../../core/errors/app-error.js';
import { AuditContext, AuditService } from '../../platform/index.js';
import { normaliseEmail } from '../domain/token.js';
import { InviteRepository } from '../repositories/invite.repository.js';
import { InviteService } from './invite.service.js';

export type InviteStatus = 'open' | 'used' | 'expired' | 'revoked';

export interface InviteView {
  id: string;
  email: string;
  role: string;
  status: InviteStatus;
  createdBy: string;
  createdAt: Date;
  expiresAt: Date;
  usedAt: Date | null;
  revokedAt: Date | null;
}

export function inviteStatus(i: { usedAt: Date | null; revokedAt: Date | null; expiresAt: Date }, now: Date): InviteStatus {
  if (i.usedAt) return 'used';
  if (i.revokedAt) return 'revoked';
  return i.expiresAt <= now ? 'expired' : 'open';
}

/**
 * Staff-facing invite operations (Admin v1). Every mutation takes the caller's transaction and writes
 * its audit row in it. The RAW token is returned to the caller once and is never stored, logged or
 * placed in an audit row; listings never expose the token or its hash.
 */
@Injectable()
export class InviteAdminService {
  constructor(
    private readonly invites: InviteRepository,
    private readonly inviteService: InviteService,
    private readonly audit: AuditService,
  ) {}

  /** Learner invites only: staff roles are granted through role management (step-up), not invites. */
  async create(tx: DbClient, input: { email: string; reason: string; extra?: Record<string, unknown> }, ctx: AuditContext, now = new Date()) {
    const email = normaliseEmail(input.email);
    if (await this.invites.findOpenByEmail(email, now, tx)) {
      throw AppError.conflict('An open invite already exists for this email. Revoke or reissue it instead.');
    }
    const created = await this.inviteService.create({ email, role: 'learner', createdBy: `admin:${ctx.actor.userId}` }, now, tx);
    await this.audit.record(tx, {
      ...ctx,
      action: 'identity.invite.created',
      targetType: 'invite',
      targetId: created.id,
      after: { email: created.email, role: created.role, expires_at: created.expiresAt, ...input.extra },
      reason: input.reason,
      reasonRequired: true,
    });
    return created; // includes the raw token: shown once, then gone
  }

  /** Staff invite (admin or instructor): caller must hold identity.staff:write and pass @RequireStepUp(). */
  async createStaff(
    tx: DbClient,
    input: { email: string; role: 'admin' | 'instructor'; reason: string },
    ctx: AuditContext,
    now = new Date(),
  ) {
    const email = normaliseEmail(input.email);
    if (await this.invites.findOpenByEmail(email, now, tx)) {
      throw AppError.conflict('An open invite already exists for this email. Revoke it first.');
    }
    const created = await this.inviteService.create({ email, role: input.role, createdBy: `admin:${ctx.actor.userId}` }, now, tx);
    await this.audit.record(tx, {
      ...ctx,
      action: 'identity.invite.created',
      targetType: 'invite',
      targetId: created.id,
      after: { email: created.email, role: created.role, expires_at: created.expiresAt },
      reason: input.reason,
      reasonRequired: true,
    });
    return created;
  }

  async revoke(tx: DbClient, inviteId: string, reason: string, ctx: AuditContext, now = new Date()) {
    const before = await this.invites.findById(inviteId, tx);
    if (!before) throw AppError.notFound('Invite not found');
    if ((await this.invites.revokeById(inviteId, now, tx)).count !== 1) {
      throw AppError.conflict(`This invite is already ${inviteStatus(before, now)} and cannot be revoked.`);
    }
    await this.audit.record(tx, {
      ...ctx,
      action: 'identity.invite.revoked',
      targetType: 'invite',
      targetId: inviteId,
      before: { email: before.email, status: inviteStatus(before, now) },
      after: { status: 'revoked' },
      reason,
      reasonRequired: true,
    });
    return before;
  }

  async get(inviteId: string, db?: DbClient) {
    return this.invites.findById(inviteId, db);
  }

  async list(now = new Date()): Promise<InviteView[]> {
    const rows = await this.invites.list();
    return rows.map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role,
      status: inviteStatus(i, now),
      createdBy: i.createdBy,
      createdAt: i.createdAt,
      expiresAt: i.expiresAt,
      usedAt: i.usedAt,
      revokedAt: i.revokedAt,
    }));
  }

  /** Open invites that expire within `hours` (overview queue). */
  async countExpiringWithin(hours: number, now = new Date()): Promise<number> {
    const until = new Date(now.getTime() + hours * 3_600_000);
    return this.invites.countOpenExpiringBetween(now, until);
  }

  /**
   * Learner-invite figures for the admin home tile (Nairobi-day windows are chosen by the caller):
   * accepted and created in the current window, accepted in the prior one, and accepted per day.
   */
  async learnerInviteStats(priorStart: Date, split: Date, end: Date) {
    const [totals, perDay] = await Promise.all([this.invites.windowTotals(priorStart, split, end), this.invites.acceptedPerDay(priorStart, end)]);
    return { ...totals, perDay };
  }
}

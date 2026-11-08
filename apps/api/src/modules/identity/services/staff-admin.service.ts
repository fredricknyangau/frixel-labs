import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { AuditContext, AuditService } from '../../platform/index.js';
import { isRole, type Role } from '../domain/roles.js';

export const GRANTABLE_ROLES = ['instructor', 'admin'] as const;
export type GrantableRole = (typeof GRANTABLE_ROLES)[number];

export interface StaffMember {
  id: string;
  email: string;
  displayName: string;
  status: string;
  roles: Role[];
  mfaEnrolled: boolean;
  activeSessions: number;
  lastSeenAt: Date | null;
}

export interface OwnSession {
  id: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  absoluteExpiresAt: Date;
  mfaVerified: boolean;
  current: boolean;
}

/**
 * Staff and access administration (Admin v1 slice 3). Every mutation takes the caller's transaction
 * and writes its audit row in it. Callers enforce the permission AND the 10-minute step-up for role
 * changes, status changes and MFA resets (PermissionsGuard + @RequireStepUp).
 *
 * Lock-out protections: nobody can remove their own admin role, disable themselves or reset their own
 * MFA here, and the last active admin can never be removed or disabled (checked under a row lock, so
 * two admins removing each other concurrently cannot both succeed).
 */
@Injectable()
export class StaffAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  // ---- public use cases: each owns ONE transaction that contains the change and its audit row ----

  changeRole(ctx: AuditContext, targetUserId: string, input: { role: GrantableRole; action: 'add' | 'remove'; reason: string }) {
    return this.prisma.$transaction((tx) => this.changeRoleIn(tx, ctx, targetUserId, input));
  }

  setStatus(ctx: AuditContext, targetUserId: string, input: { status: 'active' | 'disabled'; reason: string }) {
    return this.prisma.$transaction((tx) => this.setStatusIn(tx, ctx, targetUserId, input));
  }

  resetMfa(ctx: AuditContext, targetUserId: string, reason: string) {
    return this.prisma.$transaction((tx) => this.resetMfaIn(tx, ctx, targetUserId, reason));
  }

  revokeOwnSession(ctx: AuditContext, sessionId: string) {
    return this.prisma.$transaction((tx) => this.revokeOwnSessionIn(tx, ctx, sessionId));
  }

  async listStaff(): Promise<StaffMember[]> {
    const users = await this.prisma.user.findMany({
      where: { roles: { some: { role: { in: [...GRANTABLE_ROLES] } } } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      include: { roles: true, mfaFactor: { select: { confirmedAt: true } } },
    });
    const now = new Date();
    const sessions = await this.prisma.session.groupBy({
      by: ['userId'],
      where: { userId: { in: users.map((u) => u.id) }, revokedAt: null, expiresAt: { gt: now }, absoluteExpiresAt: { gt: now } },
      _count: { _all: true },
      _max: { lastSeenAt: true },
    });
    const bySession = new Map(sessions.map((s) => [s.userId, s]));
    return users.map((u) => ({
      id: u.id,
      email: u.email,
      displayName: u.displayName,
      status: u.status,
      roles: u.roles.map((r) => r.role).filter((r): r is Role => isRole(r)),
      mfaEnrolled: u.mfaFactor?.confirmedAt != null,
      activeSessions: bySession.get(u.id)?._count._all ?? 0,
      lastSeenAt: bySession.get(u.id)?._max.lastSeenAt ?? null,
    }));
  }

  private async changeRoleIn(
    tx: DbClient,
    ctx: AuditContext,
    targetUserId: string,
    input: { role: GrantableRole; action: 'add' | 'remove'; reason: string },
  ): Promise<{ roles: Role[] }> {
    const target = await tx.user.findUnique({ where: { id: targetUserId }, include: { roles: true } });
    if (!target) throw AppError.notFound('User not found');
    const before = target.roles.map((r) => r.role).sort();

    if (input.action === 'add') {
      if (target.status !== 'active') throw AppError.conflict('This account is disabled.');
      if (before.includes(input.role)) throw AppError.conflict(`This user already has the ${input.role} role.`);
      await tx.userRole.create({ data: { userId: targetUserId, role: input.role } });
    } else {
      if (!before.includes(input.role)) throw AppError.conflict(`This user does not have the ${input.role} role.`);
      if (input.role === 'admin') {
        if (targetUserId === ctx.actor.userId) throw AppError.conflict('You cannot remove your own admin role. Ask another admin.');
        await this.assertAnotherActiveAdmin(tx, targetUserId);
      }
      await tx.userRole.delete({ where: { userId_role: { userId: targetUserId, role: input.role } } });
      // Their sessions were created under the old role; end them so the change takes effect now.
      await tx.session.updateMany({ where: { userId: targetUserId, revokedAt: null }, data: { revokedAt: new Date() } });
    }
    const after = (await tx.userRole.findMany({ where: { userId: targetUserId } })).map((r) => r.role).sort();
    await this.audit.record(tx, {
      ...ctx,
      action: input.action === 'add' ? 'identity.role.granted' : 'identity.role.revoked',
      targetType: 'user',
      targetId: targetUserId,
      before: { roles: before },
      after: { roles: after },
      reason: input.reason,
      reasonRequired: true,
    });
    return { roles: after.filter((r): r is Role => isRole(r)) };
  }

  /** Disable (sign-out everywhere, cannot sign in) or re-enable an account. */
  private async setStatusIn(tx: DbClient, ctx: AuditContext, targetUserId: string, input: { status: 'active' | 'disabled'; reason: string }) {
    const target = await tx.user.findUnique({ where: { id: targetUserId }, include: { roles: true } });
    if (!target) throw AppError.notFound('User not found');
    if (target.status === input.status) throw AppError.conflict(`This account is already ${input.status}.`);
    if (input.status === 'disabled') {
      if (targetUserId === ctx.actor.userId) throw AppError.conflict('You cannot disable your own account.');
      if (target.roles.some((r) => r.role === 'admin')) await this.assertAnotherActiveAdmin(tx, targetUserId);
    }
    await tx.user.update({ where: { id: targetUserId }, data: { status: input.status } });
    if (input.status === 'disabled') await tx.session.updateMany({ where: { userId: targetUserId, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.audit.record(tx, {
      ...ctx,
      action: input.status === 'disabled' ? 'identity.user.disabled' : 'identity.user.enabled',
      targetType: 'user',
      targetId: targetUserId,
      before: { status: target.status },
      after: { status: input.status },
      reason: input.reason,
      reasonRequired: true,
    });
  }

  /** Remove a staff member's authenticator and recovery codes and end their sessions; they re-enrol at next sign-in. */
  private async resetMfaIn(tx: DbClient, ctx: AuditContext, targetUserId: string, reason: string) {
    if (targetUserId === ctx.actor.userId) throw AppError.conflict('You cannot reset your own authenticator here. Use a recovery code.');
    const target = await tx.user.findUnique({ where: { id: targetUserId }, include: { mfaFactor: true } });
    if (!target) throw AppError.notFound('User not found');
    if (!target.mfaFactor) throw AppError.conflict('This user has no authenticator to reset.');
    await tx.mfaRecoveryCode.deleteMany({ where: { userId: targetUserId } });
    await tx.mfaFactor.delete({ where: { userId: targetUserId } });
    await tx.session.updateMany({ where: { userId: targetUserId, revokedAt: null }, data: { revokedAt: new Date() } });
    await this.audit.record(tx, {
      ...ctx,
      action: 'identity.mfa.reset',
      targetType: 'user',
      targetId: targetUserId,
      before: { mfa_enrolled: target.mfaFactor.confirmedAt != null },
      after: { mfa_enrolled: false },
      reason,
      reasonRequired: true,
    });
  }

  async ownSessions(userId: string, currentSessionId: string, now = new Date()): Promise<OwnSession[]> {
    const rows = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: now }, absoluteExpiresAt: { gt: now } },
      orderBy: [{ lastSeenAt: 'desc' }, { id: 'desc' }],
      include: { mfa: true },
    });
    return rows.map((s) => ({
      id: s.id,
      createdAt: s.createdAt,
      lastSeenAt: s.lastSeenAt,
      expiresAt: s.expiresAt,
      absoluteExpiresAt: s.absoluteExpiresAt,
      mfaVerified: s.mfa?.mfaVerifiedAt != null,
      current: s.id === currentSessionId,
    }));
  }

  /** Own sessions only: another user's session id answers 404 exactly like a missing one. */
  private async revokeOwnSessionIn(tx: DbClient, ctx: AuditContext, sessionId: string, now = new Date()) {
    if (sessionId === ctx.actor.sessionId) throw AppError.conflict('This is the session you are using. Use Sign out instead.');
    const revoked = await tx.session.updateMany({ where: { id: sessionId, userId: ctx.actor.userId, revokedAt: null }, data: { revokedAt: now } });
    if (revoked.count !== 1) throw AppError.notFound('Session not found');
    await this.audit.record(tx, {
      ...ctx,
      action: 'identity.session.revoked',
      targetType: 'session',
      targetId: sessionId,
      after: { status: 'revoked' },
      reason: 'Revoked by its owner',
    });
  }

  /**
   * Under a lock on the admin role rows: at least one OTHER active admin must remain. Two admins
   * removing each other at the same time serialise here and the second one gets 409.
   */
  private async assertAnotherActiveAdmin(tx: DbClient, excludeUserId: string): Promise<void> {
    await tx.$queryRaw(Prisma.sql`SELECT user_id FROM identity.user_roles WHERE role = 'admin' FOR UPDATE`);
    const others = await tx.userRole.count({ where: { role: 'admin', userId: { not: excludeUserId }, user: { status: 'active' } } });
    if (others < 1) throw AppError.conflict('This is the last active admin. Promote another admin first.');
  }
}

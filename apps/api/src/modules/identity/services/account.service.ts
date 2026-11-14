import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { AuditService } from '../../platform/index.js';
import { ACCOUNT_LOCKOUT, lockoutSecondsRemaining } from '../domain/lockout.js';
import { isStaff } from '../domain/permissions.js';
import { passwordProblems } from '../domain/password-policy.js';
import { isRole, type Role } from '../domain/roles.js';
import { accountKeyFor } from '../domain/token.js';
import { LoginAttemptRepository } from '../repositories/login-attempt.repository.js';
import { MfaRepository } from '../repositories/mfa.repository.js';
import { SessionRepository } from '../repositories/session.repository.js';
import { UserRepository } from '../repositories/user.repository.js';
import type { AuthenticatedUser, UserSummary } from '../types.js';
import { PasswordService } from './password.service.js';

interface Ctx { ip: string; requestId?: string }

/**
 * Owner-only account actions (ADR-0024): change the display name, change the password, list and revoke own sessions.
 * Every method acts on the SESSION's user id, never an id from the request. Session lifetime, cookie attributes, rotation
 * and CSRF are untouched: this class only reads and revokes session rows. Neither password is ever logged or audited.
 */
@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserRepository,
    private readonly sessions: SessionRepository,
    private readonly attempts: LoginAttemptRepository,
    private readonly mfa: MfaRepository,
    private readonly passwords: PasswordService,
    private readonly audit: AuditService,
  ) {}

  async updateDisplayName(userId: string, displayName: string): Promise<UserSummary> {
    const user = await this.prisma.user.update({ where: { id: userId }, data: { displayName: displayName.trim() }, include: { roles: true } });
    return { id: user.id, email: user.email, displayName: user.displayName, roles: user.roles.map((r) => r.role).filter((r): r is Role => isRole(r)) };
  }

  /**
   * Change the password. Order matters: MFA/staff accounts are refused first (their security flows stay in Frixel Admin),
   * then the per-account lockout (a wrong current password counts exactly as a wrong login), then the current password
   * (verified with argon2 like login), then the policy for the new one. On success every OTHER session is revoked and the
   * current one kept, in one transaction with the new hash and the audit row.
   */
  async changePassword(auth: AuthenticatedUser, ctx: Ctx, input: { currentPassword: string; newPassword: string }): Promise<void> {
    const user = await this.users.findByIdWithCredential(auth.userId);
    if (!user?.credential || user.status !== 'active') throw AppError.unauthenticated();
    const roles = user.roles.map((r) => r.role).filter((r): r is Role => isRole(r));
    if (isStaff(roles) || (await this.mfa.findFactor(user.id))) {
      throw new AppError(409, 'mfa_account', 'Change this password from Frixel Admin');
    }

    const accountKey = accountKeyFor(user.email);
    const now = new Date();
    const recent = await this.attempts.recentForAccount(accountKey, new Date(now.getTime() - ACCOUNT_LOCKOUT.windowSeconds * 1000));
    const wait = lockoutSecondsRemaining(recent, ACCOUNT_LOCKOUT, now);
    if (wait > 0) {
      throw new AppError(429, 'too_many_attempts', 'Too many failed attempts. Try again later.', { retry_after_seconds: wait }, { 'Retry-After': String(wait) });
    }

    const ok = await this.passwords.verify(user.credential.passwordHash, input.currentPassword);
    await this.attempts.record({ accountKey, ip: ctx.ip, succeeded: ok });
    if (!ok) throw AppError.validationFields('Current password is incorrect', { currentPassword: ['is incorrect'] });

    const problems = passwordProblems(input.newPassword, { email: user.email, displayName: user.displayName });
    if (input.newPassword === input.currentPassword) problems.push('must be different from the current password');
    if (problems.length > 0) throw AppError.validationFields('Password does not meet the policy', { newPassword: problems });

    const passwordHash = await this.passwords.hash(input.newPassword); // slow by design: hashed BEFORE the transaction opens
    await this.prisma.$transaction(async (tx) => {
      await tx.passwordCredential.update({ where: { userId: user.id }, data: { passwordHash } });
      const revoked = await this.sessions.revokeOthers(user.id, auth.sessionId, new Date(), tx);
      await this.audit.record(tx, {
        actor: { userId: user.id, role: 'learner', sessionId: auth.sessionId },
        action: 'identity.password.changed',
        targetType: 'user',
        targetId: user.id,
        after: { other_sessions_revoked: revoked.count },
        requestId: ctx.requestId,
        ip: ctx.ip,
      });
    });
  }

  /** Nothing about device, IP or user agent: none is stored, and this slice does not start storing it. */
  async listSessions(auth: AuthenticatedUser) {
    const rows = await this.sessions.listLive(auth.userId, new Date());
    return rows.map((s) => ({ id: s.id, createdAt: s.createdAt.toISOString(), lastSeenAt: s.lastSeenAt.toISOString(), expiresAt: s.expiresAt.toISOString(), current: s.id === auth.sessionId }));
  }

  async revokeOthers(auth: AuthenticatedUser, ctx: Ctx): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const revoked = await this.sessions.revokeOthers(auth.userId, auth.sessionId, new Date(), tx);
      await this.audit.record(tx, { actor: { userId: auth.userId, role: 'learner', sessionId: auth.sessionId }, action: 'identity.sessions.revoked', targetType: 'user', targetId: auth.userId, after: { sessions_revoked: revoked.count }, requestId: ctx.requestId, ip: ctx.ip });
    });
  }

  /** Another user's id, an expired one and a missing one all answer 404. The current session gets 409. */
  async revokeOne(auth: AuthenticatedUser, ctx: Ctx, sessionId: string): Promise<void> {
    if (sessionId === auth.sessionId) throw AppError.conflict('Use Sign out for this device');
    await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const done = await tx.session.updateMany({ where: { id: sessionId, userId: auth.userId, revokedAt: null, expiresAt: { gt: now }, absoluteExpiresAt: { gt: now } }, data: { revokedAt: now } });
      if (done.count !== 1) throw AppError.notFound('Session not found');
      await this.audit.record(tx, { actor: { userId: auth.userId, role: 'learner', sessionId: auth.sessionId }, action: 'identity.sessions.revoked', targetType: 'user', targetId: auth.userId, after: { sessions_revoked: 1 }, requestId: ctx.requestId, ip: ctx.ip });
    });
  }
}

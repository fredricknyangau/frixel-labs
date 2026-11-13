import { Injectable } from '@nestjs/common';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { AuditService, type AuditContext, type AuditEventInput } from '../../platform/index.js';
import { isStaff } from '../domain/permissions.js';
import { isRole, type Role } from '../domain/roles.js';
import { generateToken, hashToken, looksLikeToken, normaliseEmail } from '../domain/token.js';

export const ENROLMENT_TOKEN_TTL_HOURS = 24;

/**
 * Authorises a staff member's FIRST authenticator enrolment (ADR-0019, decided by Fred 2026-11-08).
 * The operator issues a single-use, 24-hour code out of band (CLI), so a phished password alone cannot
 * bind an attacker's authenticator. Only the SHA-256 is stored; the raw code is returned once.
 */
@Injectable()
export class EnrolmentTokenService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Operator action (CLI, local development and emergencies). Replaces any earlier unused code for the same person. */
  async issue(input: { email: string; createdBy: string }, now = new Date()) {
    const email = normaliseEmail(input.email);
    const found = await this.prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (!found) throw AppError.notFound('No user with that email');
    return this.prisma.$transaction((tx) =>
      this.issueIn(tx, found.id, input.createdBy, now, {
        actor: null,
        action: 'identity.mfa_enrolment.issued',
        reason: `Enrolment code issued by ${input.createdBy}`,
      }),
    );
  }

  /**
   * Admin console action (POST /admin/staff/:id/enrolment-code). Same rules as the CLI, plus: not for yourself.
   * The audit row (`identity.staff.enrolment_code_issued`) is written in the same transaction as the code, so a
   * failure leaves neither behind. The caller enforces identity.staff:write and the step-up.
   */
  issueForStaff(ctx: AuditContext, targetUserId: string, reason: string, now = new Date()) {
    if (targetUserId === ctx.actor.userId) {
      throw AppError.conflict('You cannot issue an enrolment code for yourself. Ask another admin.');
    }
    return this.prisma.$transaction((tx) =>
      this.issueIn(tx, targetUserId, `admin:${ctx.actor.userId}`, now, { ...ctx, action: 'identity.staff.enrolment_code_issued', reason, reasonRequired: true }),
    );
  }

  /**
   * One implementation for both entry points. The user row is locked first, so two operators issuing at once
   * serialise: the second one replaces the first one's code and exactly one unused code remains.
   */
  private async issueIn(
    tx: DbClient,
    userId: string,
    createdBy: string,
    now: Date,
    audit: Pick<AuditEventInput, 'actor' | 'action' | 'reason' | 'reasonRequired' | 'requestId' | 'ip'>,
  ) {
    await tx.$queryRaw`SELECT id FROM identity.users WHERE id = ${userId}::uuid FOR UPDATE`;
    const user = await tx.user.findUnique({ where: { id: userId }, include: { roles: true, mfaFactor: true } });
    if (!user) throw AppError.notFound('No user with that email');
    const roles = user.roles.map((r) => r.role).filter((r): r is Role => isRole(r));
    if (!isStaff(roles)) throw AppError.conflict('This account has no staff role. Grant one first.');
    if (user.status !== 'active') throw AppError.conflict('This account is disabled.');
    if (user.mfaFactor?.confirmedAt) throw AppError.conflict('An authenticator is already enrolled. Reset it from the console first.');

    const token = generateToken();
    const expiresAt = new Date(now.getTime() + ENROLMENT_TOKEN_TTL_HOURS * 3_600_000);
    await tx.mfaEnrolmentToken.deleteMany({ where: { userId: user.id, usedAt: null } });
    await tx.mfaEnrolmentToken.create({ data: { userId: user.id, tokenHash: hashToken(token), createdBy, expiresAt } });
    await this.audit.record(tx, {
      ...audit,
      targetType: 'user',
      targetId: user.id,
      after: { expires_at: expiresAt, issued_by: createdBy }, // never the code
    });
    return { token, email: user.email, expiresAt };
  }

  /** Read-only check used by "begin": belongs to this user, unused, unexpired. Same answer for every failure. */
  async assertUsable(userId: string, rawToken: string, db: DbClient = this.prisma, now = new Date()): Promise<void> {
    if (!looksLikeToken(rawToken)) throw this.invalid();
    const row = await db.mfaEnrolmentToken.findUnique({ where: { tokenHash: hashToken(rawToken) } });
    if (!row || row.userId !== userId || row.usedAt !== null || row.expiresAt <= now) throw this.invalid();
  }

  /** Single use: the conditional UPDATE changes exactly one row for exactly one caller. Call inside the confirm transaction. */
  async consume(userId: string, rawToken: string, tx: DbClient, now = new Date()): Promise<boolean> {
    if (!looksLikeToken(rawToken)) return false;
    const done = await tx.mfaEnrolmentToken.updateMany({
      where: { tokenHash: hashToken(rawToken), userId, usedAt: null, expiresAt: { gt: now } },
      data: { usedAt: now },
    });
    return done.count === 1;
  }

  invalid(): AppError {
    return new AppError(403, 'enrolment_code_invalid', 'That enrolment code is not valid. Ask an administrator for a new one.');
  }
}

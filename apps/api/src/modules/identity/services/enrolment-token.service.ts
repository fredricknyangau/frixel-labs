import { Injectable } from '@nestjs/common';
import { DbClient } from '../../../core/database/db-client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { AuditService } from '../../platform/index.js';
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

  /** Operator action (CLI). Replaces any earlier unused code for the same person. */
  async issue(input: { email: string; createdBy: string }, now = new Date()) {
    const email = normaliseEmail(input.email);
    const user = await this.prisma.user.findUnique({ where: { email }, include: { roles: true, mfaFactor: true } });
    if (!user) throw AppError.notFound('No user with that email');
    const roles = user.roles.map((r) => r.role).filter((r): r is Role => isRole(r));
    if (!isStaff(roles)) throw AppError.conflict('This account has no staff role. Grant one first.');
    if (user.status !== 'active') throw AppError.conflict('This account is disabled.');
    if (user.mfaFactor?.confirmedAt) throw AppError.conflict('An authenticator is already enrolled. Reset it from the console first.');

    const token = generateToken();
    const expiresAt = new Date(now.getTime() + ENROLMENT_TOKEN_TTL_HOURS * 3_600_000);
    await this.prisma.$transaction(async (tx) => {
      await tx.mfaEnrolmentToken.deleteMany({ where: { userId: user.id, usedAt: null } });
      await tx.mfaEnrolmentToken.create({ data: { userId: user.id, tokenHash: hashToken(token), createdBy: input.createdBy, expiresAt } });
      await this.audit.record(tx, {
        actor: null,
        action: 'identity.mfa_enrolment.issued',
        targetType: 'user',
        targetId: user.id,
        after: { expires_at: expiresAt, issued_by: input.createdBy }, // never the code
        reason: `Enrolment code issued by ${input.createdBy}`,
      });
    });
    return { token, email, expiresAt };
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

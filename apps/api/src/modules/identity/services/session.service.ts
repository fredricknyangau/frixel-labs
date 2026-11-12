import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { isStaff } from '../domain/permissions.js';
import { isSessionLive, newSessionTimes, shouldTouch, slidingExpiry } from '../domain/session-policy.js';
import { generateToken, hashToken } from '../domain/token.js';
import { isRole, type Role } from '../domain/roles.js';
import { DbClient } from '../../../core/database/db-client.js';
import { MfaRepository } from '../repositories/mfa.repository.js';
import { SessionRepository } from '../repositories/session.repository.js';
import type { AuthenticatedUser } from '../types.js';

@Injectable()
export class SessionService {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly mfa: MfaRepository,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Create a session and return the RAW token (goes into the cookie, never
   * stored). `revokeToken` is the session presented with the login request, if
   * any: rotating means the old identifier stops working the moment a new one
   * is issued (defends against session fixation). Both happen in one
   * transaction so there is no moment with zero or two valid sessions.
   */
  async rotate(
    userId: string,
    revokeToken: string | undefined,
    now = new Date(),
    /** Staff roles get the shorter limits (ADR-0019). Omitted for learners: behaviour unchanged. */
    roles: readonly Role[] = [],
  ): Promise<{ token: string; expiresAt: Date }> {
    const token = generateToken();
    const times = newSessionTimes(now, isStaff(roles));
    await this.prisma.$transaction(async (tx) => {
      if (revokeToken) await this.sessions.revokeByTokenHash(hashToken(revokeToken), now, tx);
      await this.sessions.create({ userId, tokenHash: hashToken(token), ...times }, tx);
    });
    return { token, expiresAt: times.absoluteExpiresAt };
  }

  /** Returns the authenticated user for a raw cookie token, or null. Applies the sliding expiry. */
  async authenticate(rawToken: string, now = new Date()): Promise<AuthenticatedUser | null> {
    const session = await this.sessions.findByTokenHash(hashToken(rawToken));
    if (!session || !isSessionLive(session, now) || session.user.status !== 'active') return null;

    const roles = session.user.roles.map((r) => r.role).filter((r): r is Role => isRole(r));
    const staff = isStaff(roles);
    if (shouldTouch(session.lastSeenAt, now, staff)) {
      await this.sessions.touch(session.id, {
        lastSeenAt: now,
        expiresAt: slidingExpiry(now, session.absoluteExpiresAt, staff),
      });
    }
    return {
      userId: session.userId,
      sessionId: session.id,
      roles,
      isStaff: staff,
      mfaVerified: session.mfa?.mfaVerifiedAt != null,
      stepUpAt: session.mfa?.stepUpAt ?? null,
    };
  }

  /**
   * After a successful TOTP/recovery check: issue a NEW session (new id, new cookie token)
   * that is MFA-verified and revoke the old one (fixation defence, ADR-0019). The absolute
   * limit is carried over so MFA does not extend the session's life. Runs inside the caller's
   * transaction so the audit row commits with it.
   */
  async promoteToVerified(
    tx: DbClient,
    input: { userId: string; roles: readonly Role[]; oldSessionId: string },
    now: Date,
  ): Promise<{ token: string; expiresAt: Date }> {
    const old = await tx.session.findUnique({ where: { id: input.oldSessionId } });
    if (!old) throw new Error('session vanished during MFA');
    const token = generateToken();
    const fresh = await this.sessions.create(
      {
        userId: input.userId,
        tokenHash: hashToken(token),
        expiresAt: slidingExpiry(now, old.absoluteExpiresAt, isStaff(input.roles)),
        absoluteExpiresAt: old.absoluteExpiresAt,
      },
      tx,
    );
    await this.mfa.markSession(fresh.id, { mfaVerifiedAt: now, stepUpAt: now }, tx);
    await tx.session.updateMany({ where: { id: old.id, revokedAt: null }, data: { revokedAt: now } });
    return { token, expiresAt: old.absoluteExpiresAt };
  }

  async revoke(rawToken: string, now = new Date()): Promise<void> {
    await this.sessions.revokeByTokenHash(hashToken(rawToken), now);
  }
}

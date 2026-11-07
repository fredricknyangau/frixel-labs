import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { isSessionLive, newSessionTimes, shouldTouch, slidingExpiry } from '../domain/session-policy.js';
import { generateToken, hashToken } from '../domain/token.js';
import { isRole, type Role } from '../domain/roles.js';
import { SessionRepository } from '../repositories/session.repository.js';
import type { AuthenticatedUser } from '../types.js';

@Injectable()
export class SessionService {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly prisma: PrismaService,
  ) {}

  /**
   * Create a session and return the RAW token (goes into the cookie, never
   * stored). `revokeToken` is the session presented with the login request, if
   * any: rotating means the old identifier stops working the moment a new one
   * is issued (defends against session fixation). Both happen in one
   * transaction so there is no moment with zero or two valid sessions.
   */
  async rotate(userId: string, revokeToken: string | undefined, now = new Date()): Promise<{ token: string; expiresAt: Date }> {
    const token = generateToken();
    const times = newSessionTimes(now);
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

    if (shouldTouch(session.lastSeenAt, now)) {
      await this.sessions.touch(session.id, {
        lastSeenAt: now,
        expiresAt: slidingExpiry(now, session.absoluteExpiresAt),
      });
    }
    const roles = session.user.roles.map((r) => r.role).filter((r): r is Role => isRole(r));
    return { userId: session.userId, sessionId: session.id, roles };
  }

  async revoke(rawToken: string, now = new Date()): Promise<void> {
    await this.sessions.revokeByTokenHash(hashToken(rawToken), now);
  }
}

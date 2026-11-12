import { Injectable } from '@nestjs/common';
import { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { ACCOUNT_LOCKOUT, IP_LOCKOUT, lockoutSecondsRemaining } from '../domain/lockout.js';
import { isStaff } from '../domain/permissions.js';
import { passwordProblems } from '../domain/password-policy.js';
import { isRole, type Role } from '../domain/roles.js';
import { accountKeyFor, hashToken, looksLikeToken, normaliseEmail } from '../domain/token.js';
import { InviteRepository } from '../repositories/invite.repository.js';
import { LoginAttemptRepository } from '../repositories/login-attempt.repository.js';
import { MfaRepository } from '../repositories/mfa.repository.js';
import { UserRepository } from '../repositories/user.repository.js';
import type { UserSummary } from '../types.js';
import { InviteAcceptedHooks } from './invite-hooks.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

/** Application layer: orchestrates one use case per method (ADR-0011). */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UserRepository,
    private readonly invites: InviteRepository,
    private readonly attempts: LoginAttemptRepository,
    private readonly mfa: MfaRepository,
    private readonly hooks: InviteAcceptedHooks,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionService,
  ) {}

  /** Use case: a learner accepts an invite link and sets a password. */
  async acceptInvite(rawToken: string, input: { displayName: string; password: string }): Promise<UserSummary> {
    // Same answer for "never existed", "used", "expired" and "revoked": a probe
    // learns nothing about which invite tokens exist.
    if (!looksLikeToken(rawToken)) throw this.inviteInvalid();
    const tokenHash = hashToken(rawToken);

    // Look the invite up first only to validate the password against ITS e-mail.
    const preview = await this.invites.findByTokenHash(tokenHash);
    if (!preview) throw this.inviteInvalid();
    const problems = passwordProblems(input.password, { email: preview.email, displayName: input.displayName });
    if (problems.length > 0) throw AppError.validation('Password does not meet the policy', { password: problems });

    // Hash BEFORE opening the transaction: argon2 is deliberately slow, and a
    // transaction should not be held open (and locks held) while the CPU works.
    const passwordHash = await this.passwords.hash(input.password);

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Single-use guarantee: conditional UPDATE, then check EXACTLY one row changed.
        const consumed = await this.invites.consume(tokenHash, new Date(), tx);
        if (consumed.count !== 1) throw this.inviteInvalid();

        const invite = await this.invites.findByTokenHash(tokenHash, tx);
        if (!invite) throw this.inviteInvalid(); // unreachable, but keeps types honest
        const user = await this.users.createWithCredential(
          { email: invite.email, displayName: input.displayName.trim(), passwordHash, role: invite.role },
          tx,
        );
        await this.invites.markUsedBy(invite.id, user.id, tx);
        // Other modules may act on acceptance in THIS transaction (Academy grants the invite's course).
        await this.hooks.run(tx, { inviteId: invite.id, userId: user.id, email: invite.email, role: invite.role });
        return this.toSummary(user);
      });
    } catch (error) {
      // The transaction rolled back, so the invite is NOT consumed. The only
      // realistic unique violation is "this e-mail already has an account".
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw AppError.conflict('An account with this e-mail already exists');
      }
      throw error;
    }
  }

  /** Use case: sign in. Returns the user and the RAW session token for the cookie. */
  async login(
    input: { email: string; password: string },
    context: { ip: string; presentedSessionToken?: string },
  ): Promise<{ user: UserSummary; sessionToken: string; sessionExpiresAt: Date; mfa?: 'enrol_required' | 'verify_required' }> {
    const email = normaliseEmail(input.email);
    const accountKey = accountKeyFor(email);
    const now = new Date();

    // 1. Lockout comes BEFORE the password check, so a locked account cannot be probed.
    const [accountAttempts, ipAttempts] = await Promise.all([
      this.attempts.recentForAccount(accountKey, new Date(now.getTime() - ACCOUNT_LOCKOUT.windowSeconds * 1000)),
      this.attempts.recentForIp(context.ip, new Date(now.getTime() - IP_LOCKOUT.windowSeconds * 1000)),
    ]);
    const wait = Math.max(
      lockoutSecondsRemaining(accountAttempts, ACCOUNT_LOCKOUT, now),
      lockoutSecondsRemaining(ipAttempts, IP_LOCKOUT, now),
    );
    if (wait > 0) {
      throw new AppError(
        429,
        'too_many_attempts',
        'Too many failed sign-in attempts. Try again later.',
        { retry_after_seconds: wait },
        { 'Retry-After': String(wait) },
      );
    }

    // 2. Verify. Unknown e-mail, disabled account and wrong password are
    //    indistinguishable to the caller (same error, similar timing).
    const user = await this.users.findByEmailWithCredential(email);
    let ok = false;
    if (user?.credential && user.status === 'active') {
      ok = await this.passwords.verify(user.credential.passwordHash, input.password);
    } else {
      await this.passwords.verifyDummy(input.password);
    }

    await this.attempts.record({ accountKey, ip: context.ip, succeeded: ok });
    if (!ok || !user) throw new AppError(401, 'invalid_credentials', 'E-mail or password is incorrect');

    // 3. Rotate: new session issued, any presented session revoked.
    //    Staff get the short limits and must still pass MFA (ADR-0019). The response body
    //    gains an `mfa` field ONLY for staff; learners receive exactly what they did before.
    const summary = this.toSummary(user);
    const staff = isStaff(summary.roles);
    const session = await this.sessions.rotate(user.id, context.presentedSessionToken, now, summary.roles);
    if (!staff) return { user: summary, sessionToken: session.token, sessionExpiresAt: session.expiresAt };
    const factor = await this.mfa.findFactor(user.id);
    return {
      user: summary,
      sessionToken: session.token,
      sessionExpiresAt: session.expiresAt,
      mfa: factor?.confirmedAt ? 'verify_required' : 'enrol_required',
    };
  }

  async logout(rawToken: string): Promise<void> {
    await this.sessions.revoke(rawToken);
  }

  private inviteInvalid(): AppError {
    return new AppError(404, 'invite_invalid', 'This invite link is invalid or has expired');
  }

  private toSummary(user: { id: string; email: string; displayName: string; roles: { role: string }[] }): UserSummary {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: user.roles.map((r) => r.role).filter((r): r is Role => isRole(r)),
    };
  }
}

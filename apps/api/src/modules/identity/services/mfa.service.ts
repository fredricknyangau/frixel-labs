import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../../core/config/app-config.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { AuditService } from '../../platform/index.js';
import { ACCOUNT_LOCKOUT, lockoutSecondsRemaining } from '../domain/lockout.js';
import { decryptSecret, encryptSecret } from '../domain/mfa-crypto.js';
import { isStepUpFresh } from '../domain/session-policy.js';
import {
  generateRecoveryCode,
  hashRecoveryCode,
  looksLikeRecoveryCode,
  RECOVERY_CODE_COUNT,
} from '../domain/recovery-codes.js';
import { accountKeyFor } from '../domain/token.js';
import { base32Encode, generateTotpSecret, looksLikeTotpCode, matchTotpStep, otpauthUri } from '../domain/totp.js';
import { LoginAttemptRepository } from '../repositories/login-attempt.repository.js';
import { MfaRepository } from '../repositories/mfa.repository.js';
import { UserRepository } from '../repositories/user.repository.js';
import type { AuthenticatedUser } from '../types.js';
import { EnrolmentTokenService } from './enrolment-token.service.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

export interface MfaContext {
  ip: string;
  requestId?: string;
}

export interface MfaStatus {
  required: boolean;
  enrolled: boolean;
  verified: boolean;
  stepUpFresh: boolean;
  recoveryCodesRemaining: number;
}

const ISSUER = 'Frixel Admin';

/**
 * Staff TOTP MFA use cases (ADR-0019). Secrets, codes and recovery codes are never
 * logged and never placed in audit rows; the only place a secret leaves this class
 * is the one-time enrolment response to the user it belongs to.
 */
@Injectable()
export class MfaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly mfa: MfaRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordService,
    private readonly attempts: LoginAttemptRepository,
    private readonly sessions: SessionService,
    private readonly audit: AuditService,
    private readonly enrolmentTokens: EnrolmentTokenService,
  ) {}

  async status(auth: AuthenticatedUser, now = new Date()): Promise<MfaStatus> {
    if (!auth.isStaff) return { required: false, enrolled: false, verified: false, stepUpFresh: false, recoveryCodesRemaining: 0 };
    const factor = await this.mfa.findFactor(auth.userId);
    const enrolled = factor?.confirmedAt != null;
    return {
      required: true,
      enrolled,
      verified: auth.mfaVerified,
      stepUpFresh: isStepUpFresh(auth.stepUpAt, now),
      recoveryCodesRemaining: enrolled ? await this.mfa.countUnusedRecoveryCodes(auth.userId) : 0,
    };
  }

  /** Step 1 of enrolment. Re-asks for the password: a stolen password-only session is not enough to bind an authenticator. */
  async beginEnrol(auth: AuthenticatedUser, password: string, enrolmentToken: string, ctx: MfaContext): Promise<{ secret: string; otpauthUri: string }> {
    const key = this.requireKey();
    this.requireStaff(auth);
    const accountKey = this.accountKey(auth.userId);
    await this.assertNotLocked(accountKey);

    const user = await this.users.findByIdWithCredential(auth.userId);
    if (!user?.credential) throw AppError.unauthenticated();
    const ok = await this.passwords.verify(user.credential.passwordHash, password);
    await this.attempts.record({ accountKey, ip: ctx.ip, succeeded: ok });
    if (!ok) throw new AppError(401, 'invalid_credentials', 'Password is incorrect');

    const existing = await this.mfa.findFactor(auth.userId);
    if (existing?.confirmedAt) throw AppError.conflict('An authenticator is already enrolled. Ask an admin to reset it.');
    // The password alone is not enough: an operator-issued, single-use code is also required (ADR-0019).
    try {
      await this.enrolmentTokens.assertUsable(auth.userId, enrolmentToken);
    } catch (error) {
      await this.attempts.record({ accountKey, ip: ctx.ip, succeeded: false });
      throw error;
    }

    const secret = generateTotpSecret();
    await this.mfa.upsertUnconfirmedFactor(auth.userId, encryptSecret(secret, key));
    return { secret: base32Encode(secret), otpauthUri: otpauthUri({ secret, accountName: user.email, issuer: ISSUER }) };
  }

  /** Step 2: prove a code. Activates the factor, issues recovery codes (shown once) and a verified session. */
  async confirmEnrol(auth: AuthenticatedUser, code: string, enrolmentToken: string, ctx: MfaContext, now = new Date()) {
    const key = this.requireKey();
    this.requireStaff(auth);
    const accountKey = this.accountKey(auth.userId);
    await this.assertNotLocked(accountKey);

    const factor = await this.mfa.findFactor(auth.userId);
    if (!factor || factor.confirmedAt) throw AppError.conflict('No enrolment in progress');
    const step = matchTotpStep(decryptSecret(factor.secretCiphertext, key), code, now);

    const recoveryCodes = Array.from({ length: RECOVERY_CODE_COUNT }, generateRecoveryCode);
    const session = step === null ? null : await this.prisma.$transaction(async (tx) => {
      if ((await this.mfa.consumeStep(auth.userId, step, tx)).count !== 1) return null;
      // Burn the enrolment code in the same transaction that activates the authenticator.
      if (!(await this.enrolmentTokens.consume(auth.userId, enrolmentToken, tx, now))) throw this.enrolmentTokens.invalid();
      await this.mfa.confirmFactor(auth.userId, now, tx);
      await this.mfa.replaceRecoveryCodes(auth.userId, recoveryCodes.map(hashRecoveryCode), tx);
      const promoted = await this.sessions.promoteToVerified(tx, { userId: auth.userId, roles: auth.roles, oldSessionId: auth.sessionId }, now);
      await this.audit.record(tx, {
        actor: this.actor(auth),
        action: 'identity.mfa.enrolled',
        targetType: 'user',
        targetId: auth.userId,
        after: { factor: 'totp', recovery_codes_issued: RECOVERY_CODE_COUNT },
        requestId: ctx.requestId,
        ip: ctx.ip,
      });
      return promoted;
    });

    await this.attempts.record({ accountKey, ip: ctx.ip, succeeded: session !== null });
    if (!session) throw this.invalidCode();
    return { recoveryCodes, sessionToken: session.token, sessionExpiresAt: session.expiresAt };
  }

  /** Second step of staff sign-in: a TOTP code OR one recovery code. Returns a NEW verified session. */
  async verify(auth: AuthenticatedUser, input: { code?: string; recoveryCode?: string }, ctx: MfaContext, now = new Date()) {
    const key = this.requireKey();
    this.requireStaff(auth);
    if (auth.mfaVerified) throw AppError.conflict('This session is already verified');
    if ((input.code === undefined) === (input.recoveryCode === undefined)) {
      throw AppError.validation('Send either code or recoveryCode', { code: ['exactly one of code / recoveryCode'] });
    }
    const accountKey = this.accountKey(auth.userId);
    await this.assertNotLocked(accountKey);

    const factor = await this.mfa.findFactor(auth.userId);
    if (!factor?.confirmedAt) throw AppError.conflict('No authenticator is enrolled');

    const session = await this.prisma.$transaction(async (tx) => {
      let action: string;
      let after: Record<string, unknown>;
      if (input.code !== undefined) {
        const step = matchTotpStep(decryptSecret(factor.secretCiphertext, key), input.code, now);
        if (step === null || (await this.mfa.consumeStep(auth.userId, step, tx)).count !== 1) return null;
        action = 'identity.staff.mfa_verified';
        after = { method: 'totp' };
      } else {
        if (!looksLikeRecoveryCode(input.recoveryCode)) return null;
        if ((await this.mfa.consumeRecoveryCode(auth.userId, hashRecoveryCode(input.recoveryCode), now, tx)).count !== 1) return null;
        action = 'identity.mfa.recovery_code_used';
        after = { method: 'recovery_code', recovery_codes_remaining: await this.mfa.countUnusedRecoveryCodes(auth.userId, tx) };
      }
      const promoted = await this.sessions.promoteToVerified(tx, { userId: auth.userId, roles: auth.roles, oldSessionId: auth.sessionId }, now);
      await this.audit.record(tx, {
        actor: this.actor(auth),
        action,
        targetType: 'user',
        targetId: auth.userId,
        after,
        requestId: ctx.requestId,
        ip: ctx.ip,
      });
      return promoted;
    });

    await this.attempts.record({ accountKey, ip: ctx.ip, succeeded: session !== null });
    if (!session) throw this.invalidCode();
    return { sessionToken: session.token, sessionExpiresAt: session.expiresAt };
  }

  /** Fresh TOTP on an already verified session (role changes, suspensions). Must be a NEW time step (replay protection). */
  async stepUp(auth: AuthenticatedUser, code: string, ctx: MfaContext, now = new Date()): Promise<void> {
    const key = this.requireKey();
    this.requireStaff(auth);
    if (!auth.mfaVerified) throw new AppError(401, 'mfa_required', 'Verify your authenticator first');
    const accountKey = this.accountKey(auth.userId);
    await this.assertNotLocked(accountKey);
    const factor = await this.mfa.findFactor(auth.userId);
    if (!factor?.confirmedAt) throw AppError.conflict('No authenticator is enrolled');

    const step = matchTotpStep(decryptSecret(factor.secretCiphertext, key), code, now);
    const ok = step !== null && (await this.prisma.$transaction(async (tx) => {
      if ((await this.mfa.consumeStep(auth.userId, step, tx)).count !== 1) return false;
      await this.mfa.markSession(auth.sessionId, { stepUpAt: now }, tx);
      await this.audit.record(tx, {
        actor: this.actor(auth),
        action: 'identity.staff.step_up',
        targetType: 'user',
        targetId: auth.userId,
        requestId: ctx.requestId,
        ip: ctx.ip,
      });
      return true;
    }));
    await this.attempts.record({ accountKey, ip: ctx.ip, succeeded: ok });
    if (!ok) throw this.invalidCode();
  }

  // ---- helpers ----------------------------------------------------------

  private requireKey(): Buffer {
    const key = this.config.mfaEncryptionKey;
    if (!key) throw new AppError(503, 'mfa_unavailable', 'Staff MFA is not configured on this server');
    return key;
  }

  private requireStaff(auth: AuthenticatedUser): void {
    if (!auth.isStaff) throw AppError.forbidden();
  }

  /** MFA failures share the account lockout curve, under a key distinct from the sign-in key. */
  private accountKey(userId: string): string {
    return accountKeyFor(`mfa:${userId}`);
  }

  private async assertNotLocked(accountKey: string, now = new Date()): Promise<void> {
    const recent = await this.attempts.recentForAccount(accountKey, new Date(now.getTime() - ACCOUNT_LOCKOUT.windowSeconds * 1000));
    const wait = lockoutSecondsRemaining(recent, ACCOUNT_LOCKOUT, now);
    if (wait > 0) {
      throw new AppError(429, 'too_many_attempts', 'Too many failed attempts. Try again later.', { retry_after_seconds: wait }, { 'Retry-After': String(wait) });
    }
  }

  private invalidCode(): AppError {
    return new AppError(401, 'invalid_mfa_code', 'That code is not valid. Codes can be used once; wait for the next one if you just used it.');
  }

  private actor(auth: AuthenticatedUser) {
    return { userId: auth.userId, role: auth.roles.includes('admin') ? 'admin' : 'instructor', sessionId: auth.sessionId };
  }
}

export { looksLikeTotpCode };

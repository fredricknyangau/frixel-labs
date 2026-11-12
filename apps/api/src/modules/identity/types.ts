import type { Request } from 'express';
import type { Role } from './domain/roles.js';

/** Who is making this request, as established by SessionGuard. */
export interface AuthenticatedUser {
  userId: string;
  sessionId: string;
  roles: Role[];
  /** Holds a staff role (instructor/admin): MFA and short sessions apply (ADR-0019). */
  isStaff: boolean;
  /** This session passed a TOTP/recovery-code check. Always false for password-only sessions. */
  mfaVerified: boolean;
  /** Last successful step-up TOTP on this session, if any. */
  stepUpAt: Date | null;
}

export interface UserSummary {
  id: string;
  email: string;
  displayName: string;
  roles: Role[];
}

/** Express request after SessionGuard ran. */
export type AuthenticatedRequest = Request & { auth?: AuthenticatedUser };

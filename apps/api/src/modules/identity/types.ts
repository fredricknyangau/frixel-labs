import type { Request } from 'express';
import type { Role } from './domain/roles.js';

/** Who is making this request, as established by SessionGuard. */
export interface AuthenticatedUser {
  userId: string;
  sessionId: string;
  roles: Role[];
}

export interface UserSummary {
  id: string;
  email: string;
  displayName: string;
  roles: Role[];
}

/** Express request after SessionGuard ran. */
export type AuthenticatedRequest = Request & { auth?: AuthenticatedUser };

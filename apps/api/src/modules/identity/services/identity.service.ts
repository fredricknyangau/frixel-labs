import { Injectable } from '@nestjs/common';
import { isRole, type Role } from '../domain/roles.js';
import { UserRepository } from '../repositories/user.repository.js';
import type { AuthenticatedUser, UserSummary } from '../types.js';
import { SessionService } from './session.service.js';

/**
 * IDENTITY'S PUBLIC INTERFACE for other modules (exported from IdentityModule).
 *
 * Academy asks Identity questions through this class and never touches
 * Identity's tables, repositories or DTOs (ADR-0011). Keeping it tiny keeps the
 * boundary honest:
 *  - getUserSummary: who is this user id?
 *  - authenticate:   what does this session cookie mean? (used by SessionGuard)
 */
@Injectable()
export class IdentityService {
  constructor(
    private readonly users: UserRepository,
    private readonly sessions: SessionService,
  ) {}

  async getUserSummary(userId: string): Promise<UserSummary | null> {
    const user = await this.users.findSummaryById(userId);
    if (!user) return null;
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      roles: user.roles.map((r) => r.role).filter((r): r is Role => isRole(r)),
    };
  }

  authenticate(rawSessionToken: string): Promise<AuthenticatedUser | null> {
    return this.sessions.authenticate(rawSessionToken);
  }
}

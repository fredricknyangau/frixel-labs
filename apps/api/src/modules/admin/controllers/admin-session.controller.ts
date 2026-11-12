import { Controller, Get, UseGuards } from '@nestjs/common';
import { AppError } from '../../../core/errors/app-error.js';
import {
  CurrentUser,
  IdentityService,
  PermissionsGuard,
  permissionsFor,
  SessionGuard,
  StaffOnly,
  type AuthenticatedUser,
} from '../../identity/index.js';

/** "Who am I, and what may I do?" for the admin console shell. Any MFA-verified staff member. */
@Controller({ path: 'admin', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminSessionController {
  constructor(private readonly identity: IdentityService) {}

  @Get('me')
  @StaffOnly()
  async me(@CurrentUser() auth: AuthenticatedUser) {
    const user = await this.identity.getUserSummary(auth.userId);
    if (!user) throw AppError.unauthenticated();
    return { user, permissions: permissionsFor(auth.roles) };
  }
}

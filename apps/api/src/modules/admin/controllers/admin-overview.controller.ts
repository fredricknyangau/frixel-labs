import { Controller, Get, UseGuards } from '@nestjs/common';
import { OnboardingService } from '../../academy/index.js';
import { CurrentUser, PermissionsGuard, permissionsFor, SessionGuard, StaffOnly, type AuthenticatedUser } from '../../identity/index.js';

/** Work queues for the overview. Each queue is included only if the caller may read it. */
@Controller({ path: 'admin/overview', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminOverviewController {
  constructor(private readonly onboarding: OnboardingService) {}

  @Get()
  @StaffOnly()
  async overview(@CurrentUser() auth: AuthenticatedUser) {
    const held = new Set(permissionsFor(auth.roles));
    const [requests, expiring] = await Promise.all([
      held.has('academy.requests:read') ? this.onboarding.pendingRequestsSummary() : null,
      held.has('academy.invites:read') ? this.onboarding.expiringInvitesCount(24) : null,
    ]);
    return {
      pending_requests: requests && { count: requests.count, latest: requests.latest },
      invites_expiring_24h: expiring,
    };
  }
}

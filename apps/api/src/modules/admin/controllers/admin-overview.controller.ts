import { Controller, Get, UseGuards } from '@nestjs/common';
import { withMaskedEmail } from '../masked.js';
import { LearnerAdminService, OnboardingService } from '../../academy/index.js';
import { CurrentUser, PermissionsGuard, permissionsFor, SessionGuard, StaffOnly, type AuthenticatedUser } from '../../identity/index.js';

/** Work queues for the overview. Each queue is included only if the caller may read it. */
@Controller({ path: 'admin/overview', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminOverviewController {
  constructor(
    private readonly onboarding: OnboardingService,
    private readonly learners: LearnerAdminService,
  ) {}

  @Get()
  @StaffOnly()
  async overview(@CurrentUser() auth: AuthenticatedUser) {
    const held = new Set(permissionsFor(auth.roles));
    const [requests, expiring, awaiting] = await Promise.all([
      held.has('academy.requests:read') ? this.onboarding.pendingRequestsSummary() : null,
      held.has('academy.invites:read') ? this.onboarding.expiringInvitesCount(24) : null,
      held.has('academy.submissions:read') ? this.learners.awaitingReviewCount() : null,
    ]);
    return {
      pending_requests: requests && { count: requests.count, latest: requests.latest.map(withMaskedEmail) },
      invites_expiring_24h: expiring,
      submissions_awaiting_review: awaiting,
    };
  }
}

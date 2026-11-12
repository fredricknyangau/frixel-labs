import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { OnboardingService } from '../../academy/index.js';
import { CurrentUser, IdentityService, PermissionsGuard, permissionsFor, SessionGuard, StaffOnly, StaffThrottlerGuard, type AuthenticatedUser } from '../../identity/index.js';
import { maskEmail } from '../../platform/index.js';
import { SearchQueryDto } from '../dto/onboarding.dto.js';

const PER_GROUP = 5;

/**
 * People search for the command palette (api-contract section 6). Each group appears only if the caller may
 * read that kind of record; empty groups are left out. Results carry masked emails only. Searches are not
 * audited (no personal data is revealed) but are rate-limited: 60 per minute per staff user.
 */
@Controller({ path: 'admin/search', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard, StaffThrottlerGuard)
export class AdminSearchController {
  constructor(
    private readonly onboarding: OnboardingService,
    private readonly identity: IdentityService,
  ) {}

  @Get()
  @StaffOnly()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async search(@Query() query: SearchQueryDto, @CurrentUser() auth: AuthenticatedUser) {
    const held = new Set<string>(permissionsFor(auth.roles));
    const [requests, learners] = await Promise.all([
      held.has('academy.requests:read') ? this.onboarding.searchRequests(query.q, PER_GROUP) : [],
      held.has('academy.learners:read') ? this.identity.searchLearners(query.q, PER_GROUP) : [],
    ]);
    const groups = [
      { kind: 'access_request' as const, items: requests.map((r) => ({ id: r.id, label: r.name, sublabel: maskEmail(r.email), href: `/academy/requests?review=${r.id}` })) },
      { kind: 'learner' as const, items: learners.map((l) => ({ id: l.id, label: l.displayName, sublabel: maskEmail(l.email), href: `/academy/learners/${l.id}` })) },
    ];
    return { groups: groups.filter((g) => g.items.length > 0) };
  }
}

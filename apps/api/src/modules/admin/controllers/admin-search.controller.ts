import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CatalogueAdminService, OnboardingService } from '../../academy/index.js';
import { CurrentUser, IdentityService, PermissionsGuard, permissionsFor, SessionGuard, StaffOnly, StaffThrottlerGuard, type AuthenticatedUser } from '../../identity/index.js';
import { maskEmail } from '../../platform/index.js';
import { SearchQueryDto } from '../dto/onboarding.dto.js';

const PER_GROUP = 5;

/**
 * Search for the command palette and access-grant picker (api-contract section 6). Each group appears only
 * if the caller may read that kind of record; empty groups are left out. Results carry masked emails only.
 * Searches are not audited (no personal data is revealed) but are rate-limited: 60 per minute per staff user.
 */
@Controller({ path: 'admin/search', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard, StaffThrottlerGuard)
export class AdminSearchController {
  constructor(
    private readonly onboarding: OnboardingService,
    private readonly identity: IdentityService,
    private readonly catalogue: CatalogueAdminService,
  ) {}

  @Get()
  @StaffOnly()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async search(@Query() query: SearchQueryDto, @CurrentUser() auth: AuthenticatedUser) {
    const held = new Set<string>(permissionsFor(auth.roles));
    const needle = query.q.trim().toLowerCase();
    const [requests, learners, people, coursesData] = await Promise.all([
      held.has('academy.requests:read') ? this.onboarding.searchRequests(query.q, PER_GROUP) : [],
      held.has('academy.learners:read') ? this.identity.searchLearners(query.q, PER_GROUP) : [],
      held.has('platform.people:read') ? this.identity.listPeople({ search: query.q, limit: PER_GROUP }) : { items: [] },
      held.has('academy.catalogue:read') ? this.catalogue.listCourses() : { courses: [] },
    ]);
    const matchingCourses = coursesData.courses
      .filter((c) => c.slug.toLowerCase().includes(needle) || c.title.toLowerCase().includes(needle))
      .slice(0, PER_GROUP);
    const groups = [
      { kind: 'access_request' as const, items: requests.map((r) => ({ id: r.id, label: r.name, sublabel: maskEmail(r.email), href: `/academy/requests?review=${r.id}` })) },
      { kind: 'learner' as const, items: learners.map((l) => ({ id: l.id, label: l.displayName, sublabel: maskEmail(l.email), href: `/academy/learners/${l.id}` })) },
      { kind: 'person' as const, items: people.items.map((p) => ({ id: p.id, label: p.displayName, sublabel: `${p.roles.join(', ') || 'account'} · ${maskEmail(p.email)}`, href: `/people/${p.id}` })) },
      { kind: 'course' as const, items: matchingCourses.map((c) => ({ id: c.slug, label: c.title, sublabel: c.slug, href: `/academy/courses/${c.slug}` })) },
    ];
    return { groups: groups.filter((g) => g.items.length > 0) };
  }
}

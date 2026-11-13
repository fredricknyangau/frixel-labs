import { Controller, Get, UseGuards } from '@nestjs/common';
import { OnboardingService, PilotMetricsService } from '../../academy/index.js';
import { CurrentUser, IdentityService, InviteAdminService, PermissionsGuard, permissionsFor, SessionGuard, StaffOnly, type AuthenticatedUser } from '../../identity/index.js';
import { AuditService, waitingLabel, windowBounds } from '../../platform/index.js';
import { LeadsService } from '../../site/index.js';
import { toAuditView } from '../audit-view.js';

type AttentionKey = 'pending_requests' | 'submissions_awaiting' | 'defenses_to_record' | 'invites_expiring_24h' | 'new_leads';
interface AttentionItem {
  key: AttentionKey;
  area: 'academy' | 'site';
  count: number;
  label: string;
  detail: string | null;
  href: string;
}

/**
 * The Home work queue and Academy pilot figures (api-contract section 2). Each block is present only if the
 * caller holds its permission. ADR-0017: figures come from lesson progress, enrolment and request data only.
 */
@Controller({ path: 'admin/home', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminHomeController {
  constructor(
    private readonly metrics: PilotMetricsService,
    private readonly onboarding: OnboardingService,
    private readonly invites: InviteAdminService,
    private readonly audit: AuditService,
    private readonly identity: IdentityService,
    private readonly leads: LeadsService,
  ) {}

  @Get()
  @StaffOnly()
  async home(@CurrentUser() auth: AuthenticatedUser) {
    const held = new Set<string>(permissionsFor(auth.roles));
    const now = new Date();
    const wantsQueues = held.has('academy.requests:read') || held.has('academy.submissions:read');
    const [queues, expiring, pilot, inviteStats, recent, newLeads] = await Promise.all([
      wantsQueues ? this.metrics.queues() : null,
      held.has('academy.invites:read') ? this.onboarding.expiringInvitesCount(24) : null,
      held.has('academy.learners:read') ? this.metrics.tiles(now) : null,
      held.has('academy.learners:read') ? this.inviteStats(now) : null,
      held.has('platform.audit:read') ? this.audit.list({ limit: 5 }) : null,
      held.has('site.leads:read') ? this.leads.newCount() : null,
    ]);

    const attention: AttentionItem[] = [];
    const push = (item: AttentionItem) => item.count > 0 && attention.push(item);
    if (queues && held.has('academy.requests:read')) {
      push({ key: 'pending_requests', area: 'academy', count: queues.pendingRequests.count, label: 'Access requests waiting for a decision', detail: waitingLabel(queues.pendingRequests.oldest, now), href: '/academy/requests' });
    }
    if (queues && held.has('academy.submissions:read')) {
      push({ key: 'submissions_awaiting', area: 'academy', count: queues.submissionsAwaiting.count, label: 'Submissions waiting for review', detail: waitingLabel(queues.submissionsAwaiting.oldest, now), href: '/academy/submissions' });
      push({ key: 'defenses_to_record', area: 'academy', count: queues.defensesToRecord.count, label: 'Capstone defenses to record', detail: waitingLabel(queues.defensesToRecord.oldest, now), href: '/academy/submissions' });
    }
    if (expiring !== null) {
      push({ key: 'invites_expiring_24h', area: 'academy', count: expiring, label: 'Invites expiring within 24 hours', detail: null, href: '/academy/invites' });
    }

    if (newLeads !== null) push({ key: 'new_leads', area: 'site', count: newLeads, label: 'New website enquiries', detail: null, href: '/site/leads' });

    return {
      generated_at: now.toISOString(),
      attention,
      badges: {
        pending_requests: queues && held.has('academy.requests:read') ? queues.pendingRequests.count : null,
        submissions_awaiting: queues && held.has('academy.submissions:read') ? queues.submissionsAwaiting.count : null,
        new_leads: newLeads,
      },
      academy_pilot:
        pilot && inviteStats
          ? {
              window_days: 7 as const,
              tiles: [
                { ...label(pilot.tiles[0]!, 'Active learners'), of: null },
                { ...label(pilot.tiles[1]!, 'Lessons completed'), of: null },
                { ...label(pilot.tiles[2]!, 'Median hours to decision'), of: null },
                inviteStats,
              ],
            }
          : null,
      recent_activity: recent ? await toAuditView(recent.items, { identity: this.identity, onboarding: this.onboarding }) : null,
    };
  }

  private async inviteStats(now: Date) {
    const b = windowBounds(now);
    const s = await this.invites.learnerInviteStats(b.priorStart, b.start, b.end);
    const byDay = new Map(s.perDay.map((r) => [r.day, r.n]));
    return {
      key: 'invites_accepted' as const,
      label: 'Invites accepted',
      value: s.acceptedCur,
      of: s.createdCur,
      prior: s.acceptedPrior,
      series: b.keys.slice(7).map((k) => byDay.get(k) ?? 0),
      unit: 'count' as const,
    };
  }
}

function label<T extends { key: string }>(tile: T, text: string) {
  return { ...tile, label: text };
}

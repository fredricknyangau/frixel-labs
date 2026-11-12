import { Controller, Get, UseGuards } from '@nestjs/common';
import { PilotMetricsService } from '../../academy/index.js';
import { PermissionsGuard, RequirePermissions, SessionGuard } from '../../identity/index.js';

const LABELS = {
  requested: 'Requested access',
  approved: 'Approved',
  accepted_invite: 'Accepted invite',
  finished_lesson_1: 'Finished a lesson',
  active_7d: 'Active in the last 7 days',
} as const;

/** The Academy onboarding funnel (api-contract section 3). Counts only; no learner-private data (ADR-0017). */
@Controller({ path: 'admin/academy/funnel', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminFunnelController {
  constructor(private readonly metrics: PilotMetricsService) {}

  @Get()
  @RequirePermissions('academy.learners:read')
  async funnel() {
    const f = await this.metrics.funnel();
    return { since: f.since.toISOString(), steps: f.steps.map((s) => ({ ...s, label: LABELS[s.key] })) };
  }
}

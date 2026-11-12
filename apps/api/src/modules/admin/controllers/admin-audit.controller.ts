import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { OnboardingService } from '../../academy/index.js';
import { IdentityService, PermissionsGuard, RequirePermissions, SessionGuard } from '../../identity/index.js';
import { AuditService } from '../../platform/index.js';
import { toAuditView } from '../audit-view.js';
import { AuditQueryDto } from '../dto/audit-query.dto.js';

/** Audit log reader (ADR-0020). Newest first; keyset pagination via an opaque cursor. */
@Controller({ path: 'admin/audit', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminAuditController {
  constructor(
    private readonly audit: AuditService,
    private readonly identity: IdentityService,
    private readonly onboarding: OnboardingService,
  ) {}

  @Get()
  @RequirePermissions('platform.audit:read')
  async list(@Query() q: AuditQueryDto) {
    const page = await this.audit.list({
      actorUserId: q.actor,
      action: q.action,
      area: q.area,
      targetType: q.targetType,
      targetId: q.targetId,
      from: q.from ? new Date(q.from) : undefined,
      to: q.to ? new Date(q.to) : undefined,
      limit: q.limit ? Number(q.limit) : undefined,
      cursor: q.cursor,
    });
    const items = await toAuditView(page.items, { identity: this.identity, onboarding: this.onboarding });
    return { items, next_cursor: page.nextCursor };
  }
}

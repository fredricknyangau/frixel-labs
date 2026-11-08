import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { IdentityService, PermissionsGuard, RequirePermissions, SessionGuard } from '../../identity/index.js';
import { AuditService } from '../../platform/index.js';
import { AuditQueryDto } from '../dto/audit-query.dto.js';

/** Audit log reader (ADR-0020). Newest first; keyset pagination via an opaque cursor. */
@Controller({ path: 'admin/audit', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminAuditController {
  constructor(
    private readonly audit: AuditService,
    private readonly identity: IdentityService,
  ) {}

  @Get()
  @RequirePermissions('platform.audit:read')
  async list(@Query() q: AuditQueryDto) {
    const page = await this.audit.list({
      actorUserId: q.actor,
      action: q.action,
      targetType: q.targetType,
      targetId: q.targetId,
      from: q.from ? new Date(q.from) : undefined,
      to: q.to ? new Date(q.to) : undefined,
      limit: q.limit ? Number(q.limit) : undefined,
      cursor: q.cursor,
    });
    // Names come from Identity's public interface; the audit table itself stores only ids.
    const people = await this.identity.getUserSummaries(page.items.flatMap((i) => (i.actorUserId ? [i.actorUserId] : [])));
    const items = page.items.map((i) => {
      const p = i.actorUserId ? people.get(i.actorUserId) : undefined;
      return { ...i, actor: p ? { displayName: p.displayName, email: p.email } : null };
    });
    return { items, next_cursor: page.nextCursor };
  }
}

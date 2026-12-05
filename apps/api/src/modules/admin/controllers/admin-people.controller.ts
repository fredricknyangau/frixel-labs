import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { DataRightsService, LearnerAdminService } from '../../academy/index.js';
import { AppError } from '../../../core/errors/app-error.js';
import { CurrentUser, IdentityService, PermissionsGuard, RequirePermissions, RequireStepUp, SessionGuard, StaffThrottlerGuard, type AuthenticatedRequest, type AuthenticatedUser } from '../../identity/index.js';
import { auditContextFor } from '../audit-context.js';
import { withMaskedEmail } from '../masked.js';
import { EraseDto, LearnerAccessDto, PeopleQueryDto } from '../dto/onboarding.dto.js';

/**
 * People: every account, any role, plus the data-rights actions (ADR-0022). Composition only: identity from Identity,
 * Academy footprint, export and erasure from Academy. Emails are masked here like everywhere else.
 */
@Controller({ path: 'admin/people', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminPeopleController {
  constructor(
    private readonly identity: IdentityService,
    private readonly rights: DataRightsService,
    private readonly learners: LearnerAdminService,
  ) {}

  @Get()
  @RequirePermissions('platform.people:read')
  async list(@Query() q: PeopleQueryDto) {
    const page = await this.identity.listPeople({ search: q.search, role: q.role, status: q.status, limit: q.limit ? Number(q.limit) : undefined, cursor: q.cursor });
    const academy = await this.rights.academyUserIds(page.items.map((p) => p.id));
    return {
      items: page.items.map((p) => ({
        ...withMaskedEmail({ id: p.id, email: p.email }),
        display_name: p.displayName,
        roles: p.roles,
        status: p.status,
        created_at: p.createdAt,
        areas: academy.has(p.id) ? ['academy'] : [],
      })),
      next_cursor: page.nextCursor,
    };
  }

  @Get(':id')
  @RequirePermissions('platform.people:read')
  async detail(@Param('id', new ParseUUIDPipe()) id: string) {
    const a = await this.identity.getAccount(id);
    if (!a) throw AppError.notFound('Person not found');
    const [academy, snapshots] = await Promise.all([this.rights.summary(a.id, a.email), this.learners.snapshots([a.id])]);
    const active_courses = (snapshots.get(a.id) ?? []).filter((e) => !e.revokedAt).map((e) => e.courseSlug);
    return {
      ...withMaskedEmail({ id: a.id, email: a.email }),
      display_name: a.displayName,
      roles: a.roles,
      status: a.status,
      created_at: a.createdAt,
      academy,
      active_courses,
    };
  }

  /** Grant or revoke Academy course access for any account (including staff testing or learning). */
  @Post(':id/access')
  @RequirePermissions('academy.access:write')
  @HttpCode(204)
  async access(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: LearnerAccessDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const a = await this.identity.getAccount(id);
    if (!a) throw AppError.notFound('Person not found');
    const ctx = auditContextFor(req, auth);
    if (body.action === 'grant') await this.learners.grant(ctx, id, body.courseSlug, body.reason);
    else await this.learners.revoke(ctx, id, body.courseSlug, body.reason);
  }

  /** Data-access export: the learner record only, never an ADR-0017 private category. Audited before the file leaves. */
  @Post(':id/export')
  @UseGuards(StaffThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 600_000 } })
  @RequirePermissions('platform.dsar:write')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async exportData(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    const { filename, document } = await this.rights.exportForStaff(auditContextFor(req, auth), id);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return document;
  }

  /** Irreversible. Fresh authenticator code (step-up), a reason and the person's typed address. 409 for staff and for yourself. */
  @Post(':id/erase')
  @UseGuards(StaffThrottlerGuard)
  @Throttle({ default: { limit: 5, ttl: 600_000 } })
  @RequirePermissions('platform.dsar:write')
  @RequireStepUp()
  @HttpCode(204)
  async erase(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: EraseDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    await this.rights.erase(auditContextFor(req, auth), id, { reason: body.reason, confirmEmail: body.confirm_email });
  }
}

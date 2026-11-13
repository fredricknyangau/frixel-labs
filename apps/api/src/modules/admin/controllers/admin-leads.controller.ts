import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { CurrentUser, PermissionsGuard, RequirePermissions, SessionGuard, StaffThrottlerGuard, type AuthenticatedRequest, type AuthenticatedUser } from '../../identity/index.js';
import { LeadsService } from '../../site/index.js';
import { auditContextFor } from '../audit-context.js';
import { withMaskedEmail } from '../masked.js';
import { LeadsQueryDto, LeadStatusDto, ReasonDto } from '../dto/onboarding.dto.js';

/** Website leads (ADR-0023). Emails are masked on every read; the reveal is the only way to see one, and it is audited. */
@Controller({ path: 'admin/site/leads', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminLeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Get()
  @RequirePermissions('site.leads:read')
  async list(@Query() q: LeadsQueryDto) {
    const [page, counts] = await Promise.all([
      this.leads.list({ status: q.status ?? 'all', search: q.search, limit: q.limit ? Number(q.limit) : undefined, cursor: q.cursor }),
      this.leads.counts(),
    ]);
    return { items: page.items.map(withMaskedEmail), next_cursor: page.nextCursor, counts };
  }

  @Get(':id')
  @RequirePermissions('site.leads:read')
  async detail(@Param('id', new ParseUUIDPipe()) id: string) {
    const { staffNote, ...rest } = withMaskedEmail(await this.leads.get(id));
    return { lead: { ...rest, staff_note: staffNote } };
  }

  @Post(':id/status')
  @RequirePermissions('site.leads:write')
  @HttpCode(204)
  async setStatus(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: LeadStatusDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    await this.leads.setStatus(auditContextFor(req, auth), id, body);
  }

  /** Audited reveal (`site.lead.email_revealed`), throttled like the applicant reveal: 30 per 10 minutes, never cached. */
  @Post(':id/reveal')
  @UseGuards(StaffThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 600_000 } })
  @RequirePermissions('site.leads:write')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async reveal(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    const ctx = auditContextFor(req, auth);
    return { email: await this.leads.revealEmail(ctx, id), request_id: ctx.requestId };
  }

  @Post(':id/delete')
  @RequirePermissions('site.leads:write')
  @HttpCode(204)
  async remove(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: ReasonDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    await this.leads.remove(auditContextFor(req, auth), id, body.reason);
  }
}

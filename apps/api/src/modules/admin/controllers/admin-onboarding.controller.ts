import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { OnboardingService } from '../../academy/index.js';
import {
  CurrentUser,
  IdentityService,
  PermissionsGuard,
  RequirePermissions,
  SessionGuard,
  StaffThrottlerGuard,
  type AuthenticatedRequest,
  type AuthenticatedUser,
} from '../../identity/index.js';
import { auditContextFor } from '../audit-context.js';
import { maskEmail } from '../../platform/index.js';
import { withMaskedEmail } from '../masked.js';
import { BatchDecisionDto, CreateInviteDto, DecideRequestDto, ExportRequestsQueryDto, InvitesQueryDto, ReasonDto, RequestsQueryDto } from '../dto/onboarding.dto.js';

/**
 * Access requests and learner invites (Admin v1 slice 2). Transport only: authorise, validate,
 * call ONE service method that does the work, the audit row and the commit in one transaction.
 * Responses that carry an invite link show it ONCE; the link is never stored or logged.
 */
@Controller({ path: 'admin', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminOnboardingController {
  constructor(
    private readonly onboarding: OnboardingService,
    private readonly identity: IdentityService,
  ) {}

  @Get('access-requests')
  @RequirePermissions('academy.requests:read')
  async listRequests(@Query() q: RequestsQueryDto) {
    const page = await this.onboarding.listRequests({ status: q.status ?? 'pending', search: q.search, limit: q.limit ? Number(q.limit) : undefined, cursor: q.cursor });
    // Names of deciders come from Identity's public interface; the decision row stores ids only.
    const people = await this.identity.getUserSummaries(page.items.flatMap((i) => (i.decision ? [i.decision.decidedBy] : [])));
    const items = page.items.map((i) => ({
      ...withMaskedEmail(i),
      decided_by_display_name: i.decision ? (people.get(i.decision.decidedBy)?.displayName ?? 'Former staff member') : null,
      decided_at: i.decision?.decidedAt ?? null,
      reason: i.decision?.reason ?? null,
    }));
    return { items, next_cursor: page.nextCursor };
  }

  /**
   * CSV export with the list's filters (ADR-0022). Admin only, throttled, at most 5,000 rows, emails masked unless
   * `include_emails=true`. Declared before any `:id` route so `export` is never read as an id.
   */
  @Get('access-requests/export')
  @UseGuards(StaffThrottlerGuard)
  @Throttle({ default: { limit: 10, ttl: 600_000 } })
  @RequirePermissions('academy.requests:export')
  @Header('Cache-Control', 'no-store')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async exportRequests(@Query() q: ExportRequestsQueryDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    const { csv } = await this.onboarding.exportCsv(auditContextFor(req, auth), { status: q.status ?? 'all', search: q.search, includeEmails: q.include_emails === 'true' });
    res.setHeader('Content-Disposition', `attachment; filename="access-requests-${new Date().toISOString().slice(0, 10)}.csv"`);
    return csv;
  }

  /**
   * Decide many requests. Partial success is normal: HTTP 200 with one outcome per id. Each id runs in its
   * own transaction through the single-decision path. Invite links are returned once, in this response only.
   */
  @Post('access-requests/decisions')
  @RequirePermissions('academy.requests:decide')
  @HttpCode(200)
  async decideBatch(@Body() body: BatchDecisionDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    const items = await this.onboarding.decideBatch(auditContextFor(req, auth), body);
    return {
      results: items.map((r) => ({
        id: r.id,
        outcome: r.outcome,
        invite: r.invite && inviteBody(r.invite),
        request_id: r.requestId,
        error: r.error,
      })),
    };
  }

  @Post('access-requests/:id/decision')
  @RequirePermissions('academy.requests:decide')
  @HttpCode(200)
  async decide(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: DecideRequestDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.onboarding.decide(auditContextFor(req, auth), id, body);
    return { decision: result.decision, invite: result.invite && inviteBody(result.invite) };
  }

  /**
   * The only way to see an applicant's full email (ADR-0021): admin-only, throttled to 30 per 10 minutes
   * per staff user, audited before the address is returned, never cached.
   */
  @Post('access-requests/:id/reveal')
  @UseGuards(StaffThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 600_000 } })
  @RequirePermissions('academy.pii:reveal')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async reveal(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    const ctx = auditContextFor(req, auth);
    return { email: await this.onboarding.revealRequestEmail(ctx, id), request_id: ctx.requestId };
  }

  @Get('courses')
  @RequirePermissions('academy.invites:read')
  async courses() {
    return { items: await this.onboarding.listCourses() };
  }

  @Get('invites')
  @RequirePermissions('academy.invites:read')
  async listInvites(@Query() q: InvitesQueryDto) {
    return { items: (await this.onboarding.listInvites(q.status ?? 'all')).map(withMaskedEmail) };
  }

  @Post('invites')
  @RequirePermissions('academy.invites:write')
  async createInvite(@Body() body: CreateInviteDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    return { invite: inviteBody(await this.onboarding.createInvite(auditContextFor(req, auth), body)) };
  }

  @Post('invites/:id/revoke')
  @RequirePermissions('academy.invites:write')
  @HttpCode(204)
  async revoke(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ReasonDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.onboarding.revokeInvite(auditContextFor(req, auth), id, body.reason);
  }

  @Post('invites/:id/reissue')
  @RequirePermissions('academy.invites:write')
  async reissue(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ReasonDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    return { invite: inviteBody(await this.onboarding.reissueInvite(auditContextFor(req, auth), id, body.reason)) };
  }
}

/** `email` says whether the invite email was queued; `not_configured` means the admin must copy the link (ADR-0023). */
function inviteBody(invite: { id: string; email: string; expiresAt: Date; link: string; emailStatus: 'queued' | 'not_configured' }) {
  return { id: invite.id, email_masked: maskEmail(invite.email), expires_at: invite.expiresAt, link: invite.link, email: invite.emailStatus };
}

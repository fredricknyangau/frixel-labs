import { Throttle } from '@nestjs/throttler';
import { Body, Controller, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { LearnerAdminService } from '../../academy/index.js';
import { AppError } from '../../../core/errors/app-error.js';
import { CurrentUser, IdentityService, PermissionsGuard, RequirePermissions, SessionGuard, StaffThrottlerGuard, type AuthenticatedRequest, type AuthenticatedUser } from '../../identity/index.js';
import { auditContextFor } from '../audit-context.js';
import { withMaskedEmail } from '../masked.js';
import { LearnerAccessDto, LearnersQueryDto } from '../dto/onboarding.dto.js';

/**
 * Learners as staff may see them (ADR-0017): identity, enrolment, progress counts and capstone status.
 * Composition only: identity from Identity, enrolment from Academy. Never journal, sessions, notes, preferences.
 */
@Controller({ path: 'admin/learners', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminLearnersController {
  constructor(
    private readonly identity: IdentityService,
    private readonly learners: LearnerAdminService,
  ) {}

  @Get()
  @RequirePermissions('academy.learners:read')
  async list(@Query() q: LearnersQueryDto) {
    const page = await this.identity.listAccounts({ kind: 'learners', search: q.search, status: q.status, limit: q.limit ? Number(q.limit) : undefined, cursor: q.cursor });
    const snapshots = await this.learners.snapshots(page.items.map((u) => u.id));
    return {
      items: page.items.map((u) => ({ ...withMaskedEmail({ id: u.id, email: u.email }), displayName: u.displayName, status: u.status, createdAt: u.createdAt, enrolments: snapshots.get(u.id) ?? [] })),
      next_cursor: page.nextCursor,
    };
  }

  @Get(':id')
  @RequirePermissions('academy.learners:read')
  async detail(@Param('id', new ParseUUIDPipe()) id: string) {
    const account = await this.requireLearner(id);
    const [snapshots, capstone, progress, attempts] = await Promise.all([this.learners.snapshots([id]), this.learners.capstoneStatus(id), this.learners.progressFor(id), this.learners.attemptsFor(id)]);
    return { learner: { ...withMaskedEmail({ id: account.id, email: account.email }), displayName: account.displayName, status: account.status, createdAt: account.createdAt, roles: account.roles }, enrolments: snapshots.get(id) ?? [], capstone, progress, attempts };
  }

  /**
   * The only way to see a learner's full email (ADR-0021): admin-only, throttled to 30 per 10 minutes per
   * staff user, audited before the address is returned, never cached.
   */
  @Post(':id/reveal')
  @UseGuards(StaffThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 600_000 } })
  @RequirePermissions('academy.pii:reveal')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async reveal(@Param('id', new ParseUUIDPipe()) id: string, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    const ctx = auditContextFor(req, auth);
    return { email: await this.learners.revealEmail(ctx, id), request_id: ctx.requestId };
  }

  @Post(':id/access')
  @RequirePermissions('academy.access:write')
  @HttpCode(204)
  async access(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: LearnerAccessDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.requireLearner(id);
    const ctx = auditContextFor(req, auth);
    if (body.action === 'grant') await this.learners.grant(ctx, id, body.courseSlug, body.reason);
    else await this.learners.revoke(ctx, id, body.courseSlug, body.reason);
  }

  /** A user id that is not a learner answers 404, exactly like a missing one. */
  private async requireLearner(id: string) {
    const account = await this.identity.getAccount(id);
    if (!account || !account.roles.includes('learner')) throw AppError.notFound('Learner not found');
    return account;
  }
}

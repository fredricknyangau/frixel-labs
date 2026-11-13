import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { CapstoneAdminService, FeedbackAdminService, OutcomesService, PortfolioAdminService } from '../../academy/index.js';
import { AppError } from '../../../core/errors/app-error.js';
import { clampLimit } from '../../../core/pagination/keyset.js';
import { CurrentUser, PermissionsGuard, RequirePermissions, SessionGuard, type AuthenticatedRequest, type AuthenticatedUser } from '../../identity/index.js';
import { auditContextFor } from '../audit-context.js';
import { CapstoneProjectsQueryDto, FeedbackQueryDto, PortfoliosQueryDto, ReasonDto, TriageDto } from '../dto/onboarding.dto.js';

const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;

/**
 * Feedback inbox, portfolio moderation, capstones and the outcomes preview (ADR-0022 slice C). Transport only:
 * every mutation is ONE service call that writes its audit row in the same transaction.
 */
@Controller({ path: 'admin/academy', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminAcademyCommunityController {
  constructor(
    private readonly feedback: FeedbackAdminService,
    private readonly portfolios: PortfolioAdminService,
    private readonly capstones: CapstoneAdminService,
    private readonly outcomes: OutcomesService,
  ) {}

  @Get('feedback')
  @RequirePermissions('academy.feedback:read')
  async listFeedback(@Query() q: FeedbackQueryDto) {
    const page = await this.feedback.list({ status: q.status ?? 'new', limit: clampLimit(q.limit ? Number(q.limit) : undefined, 25, 100), cursor: q.cursor });
    return { items: page.items, next_cursor: page.nextCursor };
  }

  @Post('feedback/:id/triage')
  @RequirePermissions('academy.feedback:triage')
  @HttpCode(200)
  triage(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: TriageDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    return this.feedback.triage(auditContextFor(req, auth), id, body);
  }

  @Get('portfolios')
  @RequirePermissions('academy.portfolios:read')
  async listPortfolios(@Query() q: PortfoliosQueryDto) {
    const page = await this.portfolios.list({ state: q.state ?? 'all', limit: clampLimit(q.limit ? Number(q.limit) : undefined, 25, 100), cursor: q.cursor });
    return { items: page.items, next_cursor: page.nextCursor };
  }

  @Post('portfolios/:id/hide')
  @RequirePermissions('academy.portfolios:moderate')
  @HttpCode(204)
  async hide(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: ReasonDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    await this.portfolios.hide(auditContextFor(req, auth), id, body.reason);
  }

  @Post('portfolios/:id/unhide')
  @RequirePermissions('academy.portfolios:moderate')
  @HttpCode(204)
  async unhide(@Param('id', new ParseUUIDPipe()) id: string, @Body() body: ReasonDto, @CurrentUser() auth: AuthenticatedUser, @Req() req: AuthenticatedRequest) {
    await this.portfolios.unhide(auditContextFor(req, auth), id, body.reason);
  }

  @Get('capstones')
  @RequirePermissions('academy.catalogue:read')
  async listCapstones() {
    return { items: await this.capstones.definitions() };
  }

  @Get('capstones/:slug/projects')
  @RequirePermissions('academy.submissions:read')
  async capstoneProjects(@Param('slug') slug: string, @Query() q: CapstoneProjectsQueryDto) {
    if (!SLUG.test(slug)) throw AppError.notFound('Capstone not found');
    const page = await this.capstones.projectsFor(slug, { limit: clampLimit(q.limit ? Number(q.limit) : undefined, 25, 100), cursor: q.cursor });
    return { items: page.items, next_cursor: page.nextCursor };
  }

  @Get('outcomes-preview')
  @RequirePermissions('academy.insights:read')
  outcomesPreview() {
    return this.outcomes.preview();
  }
}

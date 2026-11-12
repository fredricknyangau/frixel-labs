import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { CapstoneAdminService } from '../../academy/index.js';
import { CurrentUser, IdentityService, PermissionsGuard, RequirePermissions, SessionGuard, type AuthenticatedRequest, type AuthenticatedUser } from '../../identity/index.js';
import { maskEmail } from '../../platform/index.js';
import { auditContextFor } from '../audit-context.js';
import { RecordDefenseDto, ReviewSubmissionDto, SubmissionsQueryDto } from '../dto/review.dto.js';

/** Capstone submissions, reviews and defences (replaces list-submissions, review-submission, record-defense). */
@Controller({ path: 'admin', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminSubmissionsController {
  constructor(
    private readonly capstone: CapstoneAdminService,
    private readonly identity: IdentityService,
  ) {}

  @Get('submissions')
  @RequirePermissions('academy.submissions:read')
  async list(@Query() q: SubmissionsQueryDto) {
    const items = await this.capstone.listSubmissions(q.status ?? 'pending');
    return { items: await this.withLearner(items), rubric: this.capstone.rubric() };
  }

  @Get('submissions/:id')
  @RequirePermissions('academy.submissions:read')
  async detail(@Param('id', new ParseUUIDPipe()) id: string) {
    const [item] = await this.withLearner([await this.capstone.getSubmission(id)]);
    return { submission: item, rubric: this.capstone.rubric() };
  }

  @Post('submissions/:id/review')
  @RequirePermissions('academy.submissions:review')
  @HttpCode(200)
  async review(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: ReviewSubmissionDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const review = await this.capstone.review(auditContextFor(req, auth), id, body);
    return { review: { id: review.id, decision: review.decision } };
  }

  @Get('projects')
  @RequirePermissions('academy.submissions:read')
  async projects() {
    const projects = await this.capstone.listProjects();
    return { items: await this.withLearner(projects.map((p) => ({ ...p, learnerId: p.userId }))) };
  }

  @Post('projects/:id/defense')
  @RequirePermissions('academy.submissions:defense')
  @HttpCode(201)
  async defense(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() body: RecordDefenseDto,
    @CurrentUser() auth: AuthenticatedUser,
    @Req() req: AuthenticatedRequest,
  ) {
    const defense = await this.capstone.recordDefense(auditContextFor(req, auth), id, body);
    return { defense: { id: defense.id, outcome: defense.outcome } };
  }

  /** Adds the learner's display name from Identity. userId is dropped from the project rows. */
  private async withLearner<T extends { learnerId: string }>(items: T[]) {
    const people = await this.identity.getUserSummaries(items.map((i) => i.learnerId));
    return items.map(({ learnerId, ...rest }) => {
      const p = people.get(learnerId);
      return { ...rest, learner: { id: learnerId, displayName: p?.displayName ?? 'Unknown', email_masked: p ? maskEmail(p.email) : null } };
    });
  }
}

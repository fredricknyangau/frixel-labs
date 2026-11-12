import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { CatalogueAdminService, PublishRunService } from '../../academy/index.js';
import { AppError } from '../../../core/errors/app-error.js';
import { clampLimit } from '../../../core/pagination/keyset.js';
import { PermissionsGuard, RequirePermissions, SessionGuard } from '../../identity/index.js';
import { EnrolmentsQueryDto, PublishRunsQueryDto } from '../dto/onboarding.dto.js';

const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;

/**
 * Catalogue, enrolments and content publishing as staff see them (ADR-0022, slice A). Read-only:
 * no learner-private data, no content bodies. Grant and revoke reuse POST /admin/learners/:id/access.
 */
@Controller({ path: 'admin/academy', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminAcademyCatalogueController {
  constructor(
    private readonly catalogue: CatalogueAdminService,
    private readonly runs: PublishRunService,
  ) {}

  @Get('courses')
  @RequirePermissions('academy.catalogue:read')
  courses() {
    return this.catalogue.listCourses();
  }

  @Get('courses/:slug')
  @RequirePermissions('academy.catalogue:read')
  course(@Param('slug') slug: string) {
    return this.catalogue.courseDetail(validSlug(slug));
  }

  @Get('courses/:slug/enrolments')
  @RequirePermissions('academy.learners:read')
  async enrolments(@Param('slug') slug: string, @Query() q: EnrolmentsQueryDto) {
    const page = await this.catalogue.enrolments(validSlug(slug), { status: q.status ?? 'active', limit: clampLimit(q.limit ? Number(q.limit) : undefined, 50, 100), cursor: q.cursor });
    return { items: page.items, next_cursor: page.nextCursor };
  }

  @Get('publish-runs')
  @RequirePermissions('academy.catalogue:read')
  async publishRuns(@Query() q: PublishRunsQueryDto) {
    const page = await this.runs.list({ limit: clampLimit(q.limit ? Number(q.limit) : undefined, 20, 100), cursor: q.cursor });
    return {
      items: page.items.map((r) => ({ id: r.id, started_at: r.startedAt, finished_at: r.finishedAt, status: r.status, trigger: r.trigger, actor: r.actor, git_sha: r.gitSha, summary: r.summary, error: r.error })),
      next_cursor: page.nextCursor,
    };
  }

  @Get('content-status')
  @RequirePermissions('academy.catalogue:read')
  async contentStatus() {
    const s = await this.runs.contentStatus();
    return {
      live: s.live && { git_sha: s.live.gitSha, finished_at: s.live.finishedAt, run_id: s.live.runId },
      latest_run: s.latestRun && { id: s.latestRun.id, status: s.latestRun.status, started_at: s.latestRun.startedAt, git_sha: s.latestRun.gitSha, error: s.latestRun.error },
      stale_running: s.staleRunning,
    };
  }
}


/** An unknown or malformed slug is a 404, never a 400: nothing about the catalogue is revealed by the shape. */
function validSlug(slug: string): string {
  if (!SLUG.test(slug)) throw AppError.notFound('Course not found');
  return slug;
}

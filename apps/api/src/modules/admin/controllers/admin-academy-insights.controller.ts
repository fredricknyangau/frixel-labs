import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { InsightsService } from '../../academy/index.js';
import { AppError } from '../../../core/errors/app-error.js';
import { PermissionsGuard, RequirePermissions, SessionGuard } from '../../identity/index.js';
import { LessonInsightsQueryDto, QuestionInsightsQueryDto } from '../dto/onboarding.dto.js';

/** Learning signals (ADR-0022 slice B): aggregates per lesson and per question. No learner ids, no answers. */
@Controller({ path: 'admin/academy/insights', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminAcademyInsightsController {
  constructor(private readonly insights: InsightsService) {}

  @Get('lessons')
  @RequirePermissions('academy.insights:read')
  lessons(@Query() q: LessonInsightsQueryDto) {
    return this.insights.lessons(q.course, this.insights.window(q.from, q.to));
  }

  @Get('questions')
  @RequirePermissions('academy.insights:read')
  async questions(@Query() q: QuestionInsightsQueryDto) {
    const limit = q.limit === undefined ? 10 : Number(q.limit);
    if (limit < 1 || limit > 25) throw AppError.validation('limit must be 1-25', { limit: ['1-25'] });
    return { items: await this.insights.questions(q.course, limit) };
  }
}

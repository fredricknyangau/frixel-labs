import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser, SessionGuard, type AuthenticatedUser } from '../../identity/index.js';
import { RateReflectionDto, ReflectDto } from '../dto/learn.dto.js';
import { PageQueryDto } from '../dto/page-query.dto.js';
import { ProgressDto, SubmitAttemptDto } from '../dto/learn.dto.js';
import { AssessmentService } from '../services/assessment.service.js';
import { LearnerService } from '../services/learner.service.js';

/**
 * Learner API. SessionGuard (from Identity's public interface) proves WHO is
 * calling; the services then check WHAT they may see (enrolment, prerequisites).
 * Authentication alone is never treated as authorisation.
 */
@Controller({ path: 'learn', version: '1' })
@UseGuards(SessionGuard)
export class LearnController {
  constructor(
    private readonly learner: LearnerService,
    private readonly assessments: AssessmentService,
  ) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.learner.dashboard(user.userId);
  }

  @Get('guides/:slug')
  guide(@CurrentUser() user: AuthenticatedUser, @Param('slug') slug: string) {
    return this.learner.guide(user.userId, slug);
  }

  @Get('courses/:course')
  outline(@CurrentUser() user: AuthenticatedUser, @Param('course') course: string) {
    return this.learner.outline(user.userId, course);
  }

  @Get('courses/:course/lessons/:lesson')
  lesson(@CurrentUser() user: AuthenticatedUser, @Param('course') course: string, @Param('lesson') lesson: string) {
    return this.learner.lesson(user.userId, course, lesson);
  }

  @Post('courses/:course/lessons/:lesson/progress')
  @HttpCode(200)
  progress(@CurrentUser() user: AuthenticatedUser, @Param('course') course: string, @Param('lesson') lesson: string, @Body() body: ProgressDto) {
    return this.learner.recordProgress(user.userId, course, lesson, body.action);
  }

  @Get('courses/:course/lessons/:lesson/assessment')
  questions(@CurrentUser() user: AuthenticatedUser, @Param('course') course: string, @Param('lesson') lesson: string) {
    return this.assessments.questions(user.userId, course, lesson);
  }

  /** 201 for a new attempt; 200 with the ORIGINAL result when the same id is replayed. */
  @Post('courses/:course/lessons/:lesson/assessment/attempts')
  async submit(
    @CurrentUser() user: AuthenticatedUser, @Param('course') course: string, @Param('lesson') lesson: string,
    @Body() body: SubmitAttemptDto, @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.assessments.submit(user.userId, course, lesson, body);
    res.status(result.replayed ? 200 : 201);
    return { attempt: result.attempt, replayed: result.replayed };
  }

  @Get('courses/:course/lessons/:lesson/assessment/attempts')
  history(@CurrentUser() user: AuthenticatedUser, @Param('course') course: string, @Param('lesson') lesson: string, @Query() q: PageQueryDto) {
    return this.assessments.history(user.userId, course, lesson, q.limit, q.offset);
  }

  /** explain_why: store the learner's explanation, return the model answer. Never scored. */
  @Post('courses/:course/lessons/:lesson/assessment/reflections')
  reflect(@CurrentUser() user: AuthenticatedUser, @Param('course') course: string, @Param('lesson') lesson: string, @Body() body: ReflectDto) {
    return this.assessments.reflect(user.userId, course, lesson, body);
  }

  @Post('reflections/:id/rating')
  @HttpCode(200)
  rate(@CurrentUser() user: AuthenticatedUser, @Param('id', new ParseUUIDPipe()) id: string, @Body() body: RateReflectionDto) {
    return this.assessments.rateReflection(user.userId, id, body.selfRating);
  }

  /** The learner explicitly asks to see the answers for one of their attempts. Recorded; idempotent. */
  @Post('courses/:course/lessons/:lesson/assessment/attempts/:attempt/reveal')
  @HttpCode(200)
  reveal(@CurrentUser() user: AuthenticatedUser, @Param('course') course: string, @Param('lesson') lesson: string, @Param('attempt', new ParseUUIDPipe()) attempt: string) {
    return this.assessments.reveal(user.userId, course, lesson, attempt);
  }
}

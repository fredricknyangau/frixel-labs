import { Body, Controller, Delete, Get, HttpCode, Param, ParseEnumPipe, Patch, ParseUUIDPipe, Post, Put, Query, UseGuards } from '@nestjs/common';
import { CurrentUser, SessionGuard, type AuthenticatedUser } from '../../identity/index.js';
import { PageQueryDto } from '../dto/page-query.dto.js';
import { ClarityDto, DeleteQueryDto, FeedbackDto, FeedbackListQueryDto, JournalCreateDto, JournalUpdateDto, NoteDto, OnboardingDto, PlanSessionDto, PutStudyWindowsDto, ReviewResultDto, ReviewRetryDto, SetupStepDto, StartBlockDto, StartTrialDto, TrialFeedbackDto, TwigDto, UpdatePreferencesDto, UpdateProfileDto } from '../dto/study.dto.js';
import { FeedbackService } from '../services/study/feedback.service.js';
import { NotesService } from '../services/study/notes.service.js';
import { JournalService } from '../services/study/journal.service.js';
import { OverviewService } from '../services/study/overview.service.js';
import { MapService } from '../services/study/map.service.js';
import { MethodService } from '../services/study/method.service.js';
import { PreferencesService } from '../services/study/preferences.service.js';
import { ReviewService } from '../services/study/review.service.js';
import { ProfileService } from '../services/study/profile.service.js';
import { SESSION_STEPS, SessionService, type SessionStep } from '../services/study/session.service.js';
import { SetupService, WeekService } from '../services/study/setup-week.service.js';
import { JourneyService } from '../services/study/journey.service.js';

const uuid = new ParseUUIDPipe({ version: undefined });

/** The study system (doc 11). Everything here is owner-only: the userId comes from the session, never from the request. */
@Controller({ path: 'academy', version: '1' })
@UseGuards(SessionGuard)
export class StudyController {
  constructor(
    private readonly prefs: PreferencesService, private readonly sessions: SessionService, private readonly methods: MethodService,
    private readonly journal: JournalService, private readonly review: ReviewService, private readonly map: MapService,
    private readonly setup: SetupService, private readonly week: WeekService,
    private readonly notes: NotesService, private readonly pilot: FeedbackService, private readonly overviewSvc: OverviewService, private readonly profile: ProfileService,
    private readonly journey: JourneyService,
  ) {}

  // preferences + onboarding
  @Get('me/preferences') getPrefs(@CurrentUser() u: AuthenticatedUser) { return this.prefs.get(u.userId); }
  @Patch('me/preferences') patchPrefs(@CurrentUser() u: AuthenticatedUser, @Body() b: UpdatePreferencesDto) { return this.prefs.update(u.userId, b); }
  @Put('me/preferences') putPrefs(@CurrentUser() u: AuthenticatedUser, @Body() b: UpdatePreferencesDto) { return this.prefs.update(u.userId, b); }
  @Post('me/onboarding') @HttpCode(200) onboard(@CurrentUser() u: AuthenticatedUser, @Body() b: OnboardingDto) { return this.prefs.onboard(u.userId, b); }

  // profile + study windows (ADR-0024; private to the learner)
  @Get('me/profile') getProfile(@CurrentUser() u: AuthenticatedUser) { return this.profile.get(u.userId); }
  @Patch('me/profile') patchProfile(@CurrentUser() u: AuthenticatedUser, @Body() b: UpdateProfileDto) { return this.profile.patch(u.userId, b); }
  @Put('me/study-windows') putWindows(@CurrentUser() u: AuthenticatedUser, @Body() b: PutStudyWindowsDto) { return this.profile.putWindows(u.userId, b.windows); }

  // sessions
  @Post('me/sessions') plan(@CurrentUser() u: AuthenticatedUser, @Body() b: PlanSessionDto) { return this.sessions.plan(u.userId, b); }
  @Get('me/sessions') listSessions(@CurrentUser() u: AuthenticatedUser) { return this.sessions.list(u.userId); }
  @Get('me/sessions/:id') getSession(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { return this.sessions.get(u.userId, id); }
  @Post('me/sessions/:id/start') @HttpCode(200) start(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { return this.sessions.start(u.userId, id); }
  @Post('me/sessions/:id/complete') @HttpCode(200) complete(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { return this.sessions.complete(u.userId, id); }
  @Post('me/sessions/:id/abandon') @HttpCode(200) abandon(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { return this.sessions.abandon(u.userId, id); }

  /** Record a guided step (plan, focus, check, reflect) once the server has seen its evidence (slice E7). Idempotent. */
  @Post('me/sessions/:id/steps/:step') @HttpCode(200) completeStep(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string, @Param('step', new ParseEnumPipe(Object.fromEntries(SESSION_STEPS.map((k) => [k, k])))) step: SessionStep) { return this.sessions.completeStep(u.userId, id, step); }

  /** Set once, after the session is completed: same rating again is a no-op, a different one is a 409. */
  @Post('me/sessions/:id/clarity') @HttpCode(200) clarity(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string, @Body() b: ClarityDto) { return this.sessions.rateClarity(u.userId, id, b.rating); }

  // focus blocks
  @Get('me/blocks/current') currentBlock(@CurrentUser() u: AuthenticatedUser) { return this.sessions.currentBlock(u.userId); }
  @Post('me/sessions/:id/blocks') @HttpCode(200) startBlock(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string, @Body() b: StartBlockDto) { return this.sessions.startBlock(u.userId, id, b); }
  @Post('me/blocks/:id/pause') @HttpCode(200) pause(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { return this.sessions.pause(u.userId, id); }
  @Post('me/blocks/:id/resume') @HttpCode(200) resume(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { return this.sessions.resume(u.userId, id); }
  @Post('me/blocks/:id/complete') @HttpCode(200) completeBlock(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { return this.sessions.completeBlock(u.userId, id); }
  @Post('me/blocks/:id/finish') @HttpCode(200) finishBlock(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { return this.sessions.finish(u.userId, id); }
  @Post('me/blocks/:id/cancel') @HttpCode(200) cancelBlock(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { return this.sessions.cancel(u.userId, id); }

  // methods + trials
  @Get('methods') listMethods() { return this.methods.list(); }
  @Get('me/method-trials') async trials(@CurrentUser() u: AuthenticatedUser) { await this.journey.assertOpen(u.userId, 'method'); return this.methods.current(u.userId); }
  @Post('me/method-trials') async startTrial(@CurrentUser() u: AuthenticatedUser, @Body() b: StartTrialDto) { await this.journey.assertOpen(u.userId, 'method'); return this.methods.startTrial(u.userId, b.methodId); }
  @Post('me/method-trials/:id/feedback') @HttpCode(200) async feedback(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string, @Body() b: TrialFeedbackDto) { await this.journey.assertOpen(u.userId, 'method'); return this.methods.feedback(u.userId, id, b); }
  @Post('me/method-trials/:id/keep') @HttpCode(200) async keep(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { await this.journey.assertOpen(u.userId, 'method'); return this.methods.keep(u.userId, id); }
  @Post('me/method-trials/:id/drop') @HttpCode(200) async drop(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { await this.journey.assertOpen(u.userId, 'method'); return this.methods.drop(u.userId, id); }

  // journal (private to the learner: ADR-0017)
  @Post('me/journal') createEntry(@CurrentUser() u: AuthenticatedUser, @Body() b: JournalCreateDto) { return this.journal.create(u.userId, b); }
  @Get('me/journal') async listEntries(@CurrentUser() u: AuthenticatedUser, @Query() q: PageQueryDto) { await this.journey.assertOpen(u.userId, 'journal'); return this.journal.list(u.userId, q.limit, q.offset); }
  @Get('me/journal/:id') async getEntry(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { await this.journey.assertOpen(u.userId, 'journal'); return this.journal.get(u.userId, id); }
  @Put('me/journal/:id') async updateEntry(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string, @Body() b: JournalUpdateDto) { await this.journey.assertOpen(u.userId, 'journal'); return this.journal.update(u.userId, id, b); }
  @Delete('me/journal/:id') async deleteEntry(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string, @Query() q: DeleteQueryDto) { await this.journey.assertOpen(u.userId, 'journal'); return this.journal.remove(u.userId, id, q.permanent === 'true'); }

  // spaced review
  @Get('me/review') async due(@CurrentUser() u: AuthenticatedUser) { await this.journey.assertOpen(u.userId, 'review'); return this.review.due(u.userId); }
  @Post('me/review/:id/result') @HttpCode(200) async reviewResult(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string, @Body() b: ReviewResultDto) { await this.journey.assertOpen(u.userId, 'review'); return this.review.result(u.userId, id, b); }

  @Post('me/review/:id/retry') @HttpCode(200) async reviewRetry(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string, @Body() b: ReviewRetryDto) { await this.journey.assertOpen(u.userId, 'review'); return this.review.retry(u.userId, id, b); }

  // map + twigs
  @Get('me/paths/:slug/map') pathMap(@CurrentUser() u: AuthenticatedUser, @Param('slug') slug: string) { return this.map.map(u.userId, slug); }
  @Post('me/twigs') addTwig(@CurrentUser() u: AuthenticatedUser, @Body() b: TwigDto) { return this.map.addTwig(u.userId, b); }
  @Delete('me/twigs/:id') removeTwig(@CurrentUser() u: AuthenticatedUser, @Param('id', uuid) id: string) { return this.map.removeTwig(u.userId, id); }

  // margin notes (private to the learner: ADR-0017)
  @Get('me/lessons/:lessonId/notes') listNotes(@CurrentUser() u: AuthenticatedUser, @Param('lessonId', uuid) lessonId: string) { return this.notes.list(u.userId, lessonId); }
  @Post('me/lessons/:lessonId/notes') addNote(@CurrentUser() u: AuthenticatedUser, @Param('lessonId', uuid) lessonId: string, @Body() b: NoteDto) { return this.notes.add(u.userId, lessonId, b.text); }
  @Put('me/lessons/:lessonId/notes/:id') updateNote(@CurrentUser() u: AuthenticatedUser, @Param('lessonId', uuid) lessonId: string, @Param('id', uuid) id: string, @Body() b: NoteDto) { return this.notes.update(u.userId, lessonId, id, b.text); }
  @Delete('me/lessons/:lessonId/notes/:id') removeNote(@CurrentUser() u: AuthenticatedUser, @Param('lessonId', uuid) lessonId: string, @Param('id', uuid) id: string) { return this.notes.remove(u.userId, lessonId, id); }

  // pilot feedback (write-only; rate-limited; the text is never logged)
  @Post('me/feedback') @HttpCode(201) sendFeedback(@CurrentUser() u: AuthenticatedUser, @Body() b: FeedbackDto) { return this.pilot.submit(u.userId, b); }

  /** The learner's own feedback with its status (ADR-0024). Never the staff note. */
  @Get('me/feedback') myFeedback(@CurrentUser() u: AuthenticatedUser, @Query() q: FeedbackListQueryDto) { return this.pilot.list(u.userId, q.cursor); }

  // setup + week
  @Get('me/setup-progress') getSetup(@CurrentUser() u: AuthenticatedUser) { return this.setup.get(u.userId); }
  @Put('me/setup-progress') putSetup(@CurrentUser() u: AuthenticatedUser, @Body() b: SetupStepDto) { return this.setup.put(u.userId, b.stepKey, b.done); }
  @Get('me/overview') overview(@CurrentUser() u: AuthenticatedUser) { return this.overviewSvc.overview(u.userId); }
  /** Which learner tools are open, and what opens the rest (journey v2). */
  @Get('me/unlocks') unlocks(@CurrentUser() u: AuthenticatedUser) { return this.journey.unlocks(u.userId); }
  @Get('me/week') getWeek(@CurrentUser() u: AuthenticatedUser) { return this.week.week(u.userId); }
}

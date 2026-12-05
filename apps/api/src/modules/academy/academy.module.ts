import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/index.js';
import { PlatformModule } from '../platform/index.js';
import { CapstoneController } from './controllers/capstone.controller.js';
import { CapstoneService } from './services/capstone.service.js';
import { LearnController } from './controllers/learn.controller.js';
import { CatalogueController } from './controllers/catalogue.controller.js';
import { CatalogueRepository } from './repositories/catalogue.repository.js';
import { PublishRepository } from './repositories/publish.repository.js';
import { LearnerRepository } from './repositories/learner.repository.js';
import { AssessmentService } from './services/assessment.service.js';
import { LearnerContextService } from './services/learner-context.service.js';
import { LearnerService } from './services/learner.service.js';
import { AccessAdminService } from './services/access-admin.service.js';
import { CatalogueService } from './services/catalogue.service.js';
import { StudyController } from './controllers/study.controller.js';
import { FeedbackService } from './services/study/feedback.service.js';
import { OverviewService } from './services/study/overview.service.js';
import { JourneyService } from './services/study/journey.service.js';
import { NotesService } from './services/study/notes.service.js';
import { JournalService } from './services/study/journal.service.js';
import { MapService } from './services/study/map.service.js';
import { MethodService } from './services/study/method.service.js';
import { PreferencesService } from './services/study/preferences.service.js';
import { ReviewService } from './services/study/review.service.js';
import { ProfileService } from './services/study/profile.service.js';
import { SessionService } from './services/study/session.service.js';
import { SetupService, WeekService } from './services/study/setup-week.service.js';
import { PublicController } from './controllers/public.controller.js';
import { LearnerExportController } from './controllers/learner-export.controller.js';
import { PortfolioController } from './controllers/portfolio.controller.js';
import { AccessRequestService } from './services/access-request.service.js';
import { OutcomesService } from './services/outcomes.service.js';
import { PortfolioService } from './services/portfolio.service.js';
import { CapstoneAdminService } from './services/capstone-admin.service.js';
import { LearnerAdminService } from './services/learner-admin.service.js';
import { OnboardingService } from './services/onboarding.service.js';
import { PilotMetricsService } from './services/pilot-metrics.service.js';
import { PublishService } from './services/publish.service.js';
import { PublishRunService } from './services/publish-run.service.js';
import { DataRightsService } from './services/data-rights.service.js';
import { FeedbackAdminService } from './services/feedback-admin.service.js';
import { PortfolioAdminService } from './services/portfolio-admin.service.js';
import { InsightsService } from './services/insights.service.js';
import { CatalogueAdminService } from './services/catalogue-admin.service.js';
import { ContentWorkspaceService } from './services/content-workspace.service.js';

/**
 * The Academy module. It imports IdentityModule to use ONLY what Identity
 * exports (SessionGuard, RolesGuard, IdentityService). The lint rule forbids
 * importing anything else from modules/identity.
 */
@Module({
  imports: [IdentityModule, PlatformModule],
  controllers: [CatalogueController, LearnController, CapstoneController, StudyController, PublicController, PortfolioController, LearnerExportController],
  providers: [CatalogueService, CatalogueRepository, PublishService, PublishRepository, LearnerRepository, LearnerContextService, LearnerService, AssessmentService, AccessAdminService, CapstoneService, PreferencesService, ProfileService, SessionService, MethodService, JournalService, ReviewService, MapService, SetupService, WeekService, NotesService, FeedbackService, OverviewService, JourneyService, AccessRequestService, OutcomesService, PortfolioService, OnboardingService, LearnerAdminService, CapstoneAdminService, PilotMetricsService, PublishRunService, CatalogueAdminService, InsightsService, FeedbackAdminService, PortfolioAdminService, DataRightsService, ContentWorkspaceService],
  exports: [OnboardingService, LearnerAdminService, CapstoneAdminService, PilotMetricsService, PublishRunService, CatalogueAdminService, InsightsService, FeedbackAdminService, PortfolioAdminService, OutcomesService, DataRightsService, ContentWorkspaceService],
})
export class AcademyModule {}

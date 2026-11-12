/** Public interface of the Academy module. */
export { AcademyModule } from './academy.module.js';
export { OnboardingService } from './services/onboarding.service.js';
export type { AccessRequestView, BatchDecisionItem, IssuedInvite, RequestStatus } from './services/onboarding.service.js';
export { LearnerAdminService } from './services/learner-admin.service.js';
export type { EnrolmentView } from './services/learner-admin.service.js';
export { CapstoneAdminService } from './services/capstone-admin.service.js';
export { PilotMetricsService, FUNNEL_WINDOW_DAYS } from './services/pilot-metrics.service.js';
export type { PilotQueues, PilotTile, FunnelStep, QueueStat } from './services/pilot-metrics.service.js';
export { PublishRunService } from './services/publish-run.service.js';
export type { PublishRunView, ContentStatus } from './services/publish-run.service.js';
export { CatalogueAdminService } from './services/catalogue-admin.service.js';
export type { CourseSummaryView, CourseDetailView, PathSummaryView, EnrolmentRowView } from './services/catalogue-admin.service.js';
export { InsightsService } from './services/insights.service.js';
export type { LessonInsightView, QuestionInsightView } from './services/insights.service.js';

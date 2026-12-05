import { Module } from '@nestjs/common';
import { AcademyModule } from '../academy/index.js';
import { IdentityModule } from '../identity/index.js';
import { PlatformModule } from '../platform/index.js';
import { SiteModule } from '../site/index.js';
import { AdminAuditController } from './controllers/admin-audit.controller.js';
import { AdminProductsController } from './controllers/admin-products.controller.js';
import { AdminLearnersController } from './controllers/admin-learners.controller.js';
import { AdminStaffController } from './controllers/admin-staff.controller.js';
import { AdminSubmissionsController } from './controllers/admin-submissions.controller.js';
import { AdminOnboardingController } from './controllers/admin-onboarding.controller.js';
import { AdminFunnelController } from './controllers/admin-funnel.controller.js';
import { AdminHomeController } from './controllers/admin-home.controller.js';
import { AdminSearchController } from './controllers/admin-search.controller.js';
import { AdminRegistryController } from './controllers/admin-registry.controller.js';
import { AdminAcademyCatalogueController } from './controllers/admin-academy-catalogue.controller.js';
import { AdminContentEditorController } from './controllers/admin-content-editor.controller.js';
import { AdminPeopleController } from './controllers/admin-people.controller.js';
import { AdminAcademyCommunityController } from './controllers/admin-academy-community.controller.js';
import { AdminAcademyInsightsController } from './controllers/admin-academy-insights.controller.js';
import { AdminLeadsController } from './controllers/admin-leads.controller.js';
import { AdminMessagesController } from './controllers/admin-messages.controller.js';
import { AdminSessionController } from './controllers/admin-session.controller.js';

/**
 * The admin API facade (ADR-0018/0019). Controllers only: no tables, no business rules.
 * Each route declares its permission; the services it calls live in the owning modules.
 * It exists so Identity can depend on Platform (audit) without Platform depending on Identity.
 */
@Module({
  imports: [IdentityModule, PlatformModule, AcademyModule, SiteModule],
  controllers: [AdminSessionController, AdminAuditController, AdminOnboardingController, AdminLearnersController, AdminSubmissionsController, AdminStaffController, AdminProductsController, AdminRegistryController, AdminHomeController, AdminFunnelController, AdminSearchController, AdminAcademyCatalogueController, AdminContentEditorController, AdminAcademyInsightsController, AdminAcademyCommunityController, AdminPeopleController, AdminMessagesController, AdminLeadsController],
})
export class AdminModule {}

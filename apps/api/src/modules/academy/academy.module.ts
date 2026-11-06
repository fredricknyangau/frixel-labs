import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/index.js';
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
import { PublishService } from './services/publish.service.js';

/**
 * The Academy module. It imports IdentityModule to use ONLY what Identity
 * exports (SessionGuard, RolesGuard, IdentityService). The lint rule forbids
 * importing anything else from modules/identity.
 */
@Module({
  imports: [IdentityModule],
  controllers: [CatalogueController, LearnController, CapstoneController],
  providers: [CatalogueService, CatalogueRepository, PublishService, PublishRepository, LearnerRepository, LearnerContextService, LearnerService, AssessmentService, AccessAdminService, CapstoneService],
})
export class AcademyModule {}

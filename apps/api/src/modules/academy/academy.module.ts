import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/index.js';
import { CatalogueController } from './controllers/catalogue.controller.js';
import { CatalogueRepository } from './repositories/catalogue.repository.js';
import { PublishRepository } from './repositories/publish.repository.js';
import { CatalogueService } from './services/catalogue.service.js';
import { PublishService } from './services/publish.service.js';

/**
 * The Academy module. It imports IdentityModule to use ONLY what Identity
 * exports (SessionGuard, RolesGuard, IdentityService). The lint rule forbids
 * importing anything else from modules/identity.
 */
@Module({
  imports: [IdentityModule],
  controllers: [CatalogueController],
  providers: [CatalogueService, CatalogueRepository, PublishService, PublishRepository],
})
export class AcademyModule {}

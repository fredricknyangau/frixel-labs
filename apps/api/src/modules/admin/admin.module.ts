import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/index.js';
import { PlatformModule } from '../platform/index.js';
import { AdminAuditController } from './controllers/admin-audit.controller.js';
import { AdminSessionController } from './controllers/admin-session.controller.js';

/**
 * The admin API facade (ADR-0018/0019). Controllers only: no tables, no business rules.
 * Each route declares its permission; the services it calls live in the owning modules.
 * It exists so Identity can depend on Platform (audit) without Platform depending on Identity.
 */
@Module({
  imports: [IdentityModule, PlatformModule],
  controllers: [AdminSessionController, AdminAuditController],
})
export class AdminModule {}

import { Module } from '@nestjs/common';
import { AuditService } from './services/audit.service.js';

/** Cross-cutting platform services (ADR-0020). Depends on no other domain module. */
@Module({ providers: [AuditService], exports: [AuditService] })
export class PlatformModule {}

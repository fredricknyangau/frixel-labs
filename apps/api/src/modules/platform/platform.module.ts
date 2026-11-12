import { Module } from '@nestjs/common';
import { ProductsService } from './services/products.service.js';
import { AuditService } from './services/audit.service.js';

/** Cross-cutting platform services (ADR-0020). Depends on no other domain module. */
@Module({ providers: [AuditService, ProductsService], exports: [AuditService, ProductsService] })
export class PlatformModule {}

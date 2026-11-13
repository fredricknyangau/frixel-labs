import { Module } from '@nestjs/common';
import { PlatformModule } from '../platform/index.js';
import { LeadsController } from './controllers/leads.controller.js';
import { LeadsService } from './services/leads.service.js';

/** Company-website enquiries (ADR-0023). Owns the `site` schema; uses Platform only through its index. */
@Module({ imports: [PlatformModule], controllers: [LeadsController], providers: [LeadsService], exports: [LeadsService] })
export class SiteModule {}

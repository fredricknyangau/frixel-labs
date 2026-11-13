import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from './core/config/env.js';
import { CoreModule } from './core/core.module.js';
import { HealthModule } from './core/health/health.module.js';
import { AppLoggerModule } from './core/logging/logging.module.js';
import { AdminModule } from './modules/admin/index.js';
import { AcademyModule } from './modules/academy/index.js';
import { IdentityModule } from './modules/identity/index.js';
import { PlatformModule } from './modules/platform/index.js';
import { SiteModule } from './modules/site/index.js';

/**
 * Composition root: the only place that knows every module exists.
 * Domain modules (Identity, Academy) are added here as slices land.
 */
@Module({
  imports: [
    // `validate` runs Zod over process.env at startup (fail fast on bad config).
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv, cache: true }),
    CoreModule,
    AppLoggerModule,
    HealthModule,
    IdentityModule,
    PlatformModule,
    AcademyModule,
    SiteModule,
    AdminModule,
  ],
})
export class AppModule {}

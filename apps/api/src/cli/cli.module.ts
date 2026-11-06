import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { validateEnv } from '../core/config/env.js';
import { CoreModule } from '../core/core.module.js';
import { AcademyModule } from '../modules/academy/index.js';
import { IdentityModule } from '../modules/identity/index.js';

/**
 * A Nest application CONTEXT (no HTTP server) for operator commands. It reuses
 * the same modules, repositories and validation as the API, so the CLI can never
 * drift from the rules the API enforces.
 */
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }), CoreModule, IdentityModule, AcademyModule],
})
export class CliModule {}

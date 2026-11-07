import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

/**
 * @Global so every module can inject PrismaService without importing this
 * module. PrismaService is infrastructure shared by all domains; what each
 * module may READ is governed by the module-boundary rule (ADR-0011), not by
 * hiding the client.
 */
@Global()
@Module({ providers: [PrismaService], exports: [PrismaService] })
export class PrismaModule {}

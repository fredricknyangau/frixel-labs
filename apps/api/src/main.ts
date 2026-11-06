import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module.js';
import { configureApp } from './app.factory.js';
import { AppConfig } from './core/config/app-config.js';

async function bootstrap(): Promise<void> {
  // bufferLogs: hold early logs until the pino logger is attached.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  configureApp(app);
  const config = app.get(AppConfig);

  // OpenAPI docs are a development aid only: never exposed in production.
  if (!config.isProduction) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('Frixel API').setVersion('1').addCookieAuth(config.sessionCookieName).build(),
    );
    SwaggerModule.setup('api/v1/docs', app, document);
  }

  // Lets Nest run onModuleDestroy (closing the Prisma pool) on SIGTERM/SIGINT.
  app.enableShutdownHooks();

  await app.listen(config.port, config.host);
  app.get(Logger).log(`API listening on http://${config.host}:${config.port}/api/v1`);
}

await bootstrap();

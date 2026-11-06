import { VersioningType } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppConfig } from './core/config/app-config.js';

/**
 * Everything about the HTTP app that is NOT a provider: middleware, URL prefix
 * and versioning. Shared by main.ts and the e2e tests so tests exercise the same
 * configuration production runs.
 */
export function configureApp(app: NestExpressApplication): void {
  const config = app.get(AppConfig);

  app.useLogger(app.get(Logger));

  // Behind the Next.js rewrite, the client IP arrives in X-Forwarded-For.
  // We trust exactly N hops so a client cannot spoof its IP (rate limits,
  // lockouts and logs depend on it). See ADR-0015.
  app.set('trust proxy', config.trustProxyHops);

  // Secure default HTTP headers (CSP, X-Content-Type-Options, HSTS, ...).
  // This API serves JSON only, so helmet's strict defaults cost nothing.
  app.use(helmet());
  app.use(cookieParser());

  // URL-based versioning (ADR-0007): global prefix `api` + URI version `v1`
  // => /api/v1/...
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
}

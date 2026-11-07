import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppConfig } from '../config/app-config.js';
import { AppError } from '../errors/app-error.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie-authenticated browsers (ADR-0015). Registered as a
 * GLOBAL guard so no route can forget it.
 *
 * Three independent layers; an attacker page on another site defeats none:
 *  1. The session cookie is SameSite=Lax: browsers do not attach it to
 *     cross-site POST/PUT/PATCH/DELETE requests.
 *  2. The request's Origin (or Referer) must be one of our own public origins.
 *     Browsers set Origin themselves and page scripts cannot forge it.
 *  3. A custom header `X-Frixel-Request: 1` is required. A cross-site <form>
 *     cannot add custom headers, and a cross-origin fetch() that adds one
 *     triggers a CORS preflight the API never approves.
 *
 * Safe methods (GET/HEAD/OPTIONS) never change state in this API, so they are
 * not checked.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly config: AppConfig) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(request.method)) return true;

    if (request.header('x-frixel-request') !== '1') {
      throw new AppError(403, 'csrf_rejected', 'Missing required request header');
    }

    const origin = request.header('origin') ?? this.originOf(request.header('referer'));
    if (!origin || !this.config.allowedOrigins.includes(origin)) {
      throw new AppError(403, 'csrf_rejected', 'Request origin is not allowed');
    }
    return true;
  }

  private originOf(url: string | undefined): string | undefined {
    if (!url) return undefined;
    try {
      return new URL(url).origin;
    } catch {
      return undefined;
    }
  }
}

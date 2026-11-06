import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { LoggerModule } from 'nestjs-pino';
import { AppConfig } from '../config/app-config.js';

/** An inbound X-Request-ID is trusted only if it looks like a plain token. */
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

type LoggedRequest = IncomingMessage & {
  id?: string | number;
  auth?: { userId?: string };
  route?: { path?: string };
};

/**
 * The matched route PATTERN (e.g. `/api/v1/auth/invites/:token/accept`), never
 * the raw URL. The raw URL would put invite tokens and other path parameters
 * into the logs.
 */
function routeOf(req: LoggedRequest): string {
  const raw = (req as { raw?: LoggedRequest }).raw ?? req;
  const base = (raw as { baseUrl?: string }).baseUrl ?? '';
  return raw.route?.path ? `${base}${raw.route.path}` : 'unmatched';
}

/**
 * Structured JSON logging via nestjs-pino (ADR-0011, docs 11 §7-§11).
 *
 * One line per request with exactly: request_id, route, method, status,
 * duration_ms, user_id. We deliberately do NOT log request bodies, query
 * strings, cookies, or the Authorization header. `redact` is a second line of
 * defence in case a future change adds such a field to a log line.
 */
export const AppLoggerModule = LoggerModule.forRootAsync({
  inject: [AppConfig],
  useFactory: (config: AppConfig) => ({
    pinoHttp: {
      level: config.isTest ? 'silent' : config.logLevel,
      genReqId: (req: IncomingMessage, res: ServerResponse) => {
        const inbound = req.headers['x-request-id'];
        const candidate = Array.isArray(inbound) ? inbound[0] : inbound;
        const id = candidate && SAFE_REQUEST_ID.test(candidate) ? candidate : randomUUID();
        res.setHeader('X-Request-ID', id);
        return id;
      },
      redact: {
        paths: [
          'req.headers.cookie',
          'req.headers.authorization',
          'res.headers["set-cookie"]',
          '*.password',
          '*.token',
          '*.passwordHash',
        ],
        censor: '[redacted]',
      },
      // Replace pino-http's default `req`/`res` objects (which include all headers).
      serializers: { req: () => undefined, res: () => undefined },
      customSuccessObject: (req: LoggedRequest, res: ServerResponse, val: { responseTime?: number }) => ({
        request_id: req.id,
        route: routeOf(req),
        method: req.method,
        status: res.statusCode,
        duration_ms: val.responseTime,
        user_id: req.auth?.userId ?? null,
      }),
      customErrorObject: (req: LoggedRequest, res: ServerResponse, _err: Error, val: { responseTime?: number }) => ({
        request_id: req.id,
        route: routeOf(req),
        method: req.method,
        status: res.statusCode,
        duration_ms: val.responseTime,
        user_id: req.auth?.userId ?? null,
      }),
      // Health probes would drown out real traffic.
      autoLogging: { ignore: (req: IncomingMessage) => (req.url ?? '').startsWith('/api/v1/health') },
      transport: config.nodeEnv === 'development' ? { target: 'pino-pretty', options: { singleLine: true } } : undefined,
    },
  }),
});

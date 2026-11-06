import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { Prisma } from '../../generated/prisma/client.js';
import { AppError, type ErrorCode } from './app-error.js';

interface Envelope {
  status: number;
  code: ErrorCode;
  message: string;
  details?: unknown;
  headers?: Record<string, string>;
}

const CODE_BY_STATUS: Record<number, ErrorCode> = {
  400: 'bad_request',
  401: 'unauthenticated',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
  413: 'payload_too_large',
  429: 'rate_limited',
  503: 'service_unavailable',
};

/**
 * The ONE place where every error becomes an HTTP response.
 *
 * `@Catch()` with no arguments catches everything, including errors Nest or
 * libraries throw that we never wrote. Rules:
 *  - expected errors (AppError, HttpException) keep their status and code;
 *  - known Prisma errors are mapped (P2002 unique violation → 409, P2025 record
 *    not found → 404) so no repository has to remember to do it;
 *  - anything else is logged with its stack trace SERVER-SIDE and the client
 *    only ever sees a generic 500. Stack traces never leave the server.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request & { id?: string | number }>();
    const envelope = this.toEnvelope(exception);

    if (envelope.status >= 500) {
      this.logger.error(
        { request_id: String(request.id ?? ''), err: exception },
        'Unhandled error while processing request',
      );
    }
    if (envelope.headers) response.set(envelope.headers);
    response.status(envelope.status).json({
      error: {
        code: envelope.code,
        message: envelope.message,
        ...(envelope.details !== undefined ? { details: envelope.details } : {}),
        request_id: String(request.id ?? ''),
      },
    });
  }

  private toEnvelope(exception: unknown): Envelope {
    if (exception instanceof AppError) {
      return {
        status: exception.status,
        code: exception.code,
        message: exception.message,
        details: exception.details,
        headers: exception.headers,
      };
    }

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      // Reference: https://www.prisma.io/docs/orm/reference/error-reference
      switch (exception.code) {
        case 'P2002': // unique constraint failed
          return { status: 409, code: 'conflict', message: 'That resource already exists' };
        case 'P2025': // an operation depends on a record that was not found
          return { status: 404, code: 'not_found', message: 'Not found' };
        case 'P2003': // foreign key constraint failed
          return { status: 409, code: 'conflict', message: 'The request conflicts with related data' };
        default:
          return this.internal();
      }
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      // ValidationPipe (see validation.ts) puts structured details here.
      let details: unknown =
        typeof body === 'object' && body !== null && 'details' in body
          ? (body as { details: unknown }).details
          : undefined;
      // Terminus readiness failures (503) carry a per-dependency status report
      // that is safe and useful to operators.
      if (status === 503 && typeof body === 'object' && body !== null) details = body;
      const code: ErrorCode =
        details !== undefined && status === 400 ? 'validation_error' : (CODE_BY_STATUS[status] ?? 'bad_request');
      return {
        status,
        code,
        message:
          status === 400 && details !== undefined
            ? 'Request validation failed'
            : status === 503
              ? 'Service not ready'
              : this.publicMessage(exception, status),
        details,
      };
    }

    // Express body-parser errors (malformed JSON, payload too large) are plain
    // objects with `status`/`type`, not HttpExceptions.
    if (typeof exception === 'object' && exception !== null && 'type' in exception) {
      const type = (exception as { type: string }).type;
      if (type === 'entity.parse.failed') {
        return { status: 400, code: 'bad_request', message: 'Malformed JSON body' };
      }
      if (type === 'entity.too.large') {
        return { status: 413, code: 'payload_too_large', message: 'Request body too large' };
      }
    }

    return this.internal();
  }

  /** HttpException messages from Nest itself are safe, short and generic. */
  private publicMessage(exception: HttpException, status: number): string {
    return status >= 500 ? 'Internal server error' : exception.message;
  }

  private internal(): Envelope {
    return { status: HttpStatus.INTERNAL_SERVER_ERROR, code: 'internal_error', message: 'Internal server error' };
  }
}

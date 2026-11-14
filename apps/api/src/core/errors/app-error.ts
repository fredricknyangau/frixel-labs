import { HttpStatus } from '@nestjs/common';

/** Stable, machine-readable error codes. Clients switch on these, never on messages. */
export type ErrorCode =
  | 'validation_error'
  | 'unauthenticated'
  | 'forbidden'
  | 'csrf_rejected'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  | 'invalid_credentials'
  | 'too_many_attempts'
  | 'invite_invalid'
  | 'mfa_required'
  | 'step_up_required'
  | 'mfa_unavailable'
  | 'enrolment_code_invalid'
  | 'invalid_mfa_code'
  | 'already_decided'
  | 'prerequisite_not_met'
  | 'mfa_account'
  | 'lesson_locked'
  | 'tool_locked'
  | 'internal_error'
  | 'service_unavailable'
  | 'payload_too_large'
  | 'bad_request';

/**
 * An error we THROW ON PURPOSE for an expected failure (business rule, auth,
 * missing resource). The global exception filter turns it into the standard
 * `{ error: { code, message, details?, request_id } }` envelope.
 *
 * WHY our own class instead of Nest's HttpException subclasses: it carries a
 * stable `code`, and the domain/service layers can throw it without caring
 * about HTTP semantics beyond a status number.
 */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
    readonly headers?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
  }

  static validation(message: string, details?: unknown) {
    return new AppError(HttpStatus.BAD_REQUEST, 'validation_error', message, details);
  }
  /** A 400 whose details use the SAME shape as DTO errors: `[{ field, problems: [...] }]`. */
  static validationFields(message: string, fields: Record<string, string[]>) {
    return AppError.validation(message, Object.entries(fields).map(([field, problems]) => ({ field, problems })));
  }
  static unauthenticated(message = 'Authentication required') {
    return new AppError(HttpStatus.UNAUTHORIZED, 'unauthenticated', message);
  }
  static forbidden(message = 'You do not have permission to do that') {
    return new AppError(HttpStatus.FORBIDDEN, 'forbidden', message);
  }
  /**
   * Used for resources the caller must not even know exist (for example a
   * course they are not enrolled in): 404, never 403.
   */
  static notFound(message = 'Not found') {
    return new AppError(HttpStatus.NOT_FOUND, 'not_found', message);
  }
  static conflict(message: string, details?: unknown) {
    return new AppError(HttpStatus.CONFLICT, 'conflict', message, details);
  }
  /** A lesson in a learning path is not open until the one before it is complete (ADR-0024 amendment, slice E7). */
  static lessonLocked(details: unknown) {
    return new AppError(HttpStatus.FORBIDDEN, 'lesson_locked', 'Finish the previous lesson first', details);
  }
  /** A learner tool (journal, review, method trial) opens on evidence, one step at a time (journey v2). */
  static toolLocked(details: unknown) {
    return new AppError(HttpStatus.FORBIDDEN, 'tool_locked', 'This opens later in your journey', details);
  }
  static prerequisiteNotMet(details: unknown) {
    return new AppError(
      HttpStatus.CONFLICT,
      'prerequisite_not_met',
      'Complete the prerequisite lessons first',
      details,
    );
  }
}

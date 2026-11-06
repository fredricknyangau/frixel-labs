import { BadRequestException, ValidationError, ValidationPipe } from '@nestjs/common';

interface FieldProblem {
  field: string;
  problems: string[];
}

/** Flattens class-validator's nested errors into [{ field: "a.b", problems: [...] }]. */
function flatten(errors: ValidationError[], parent = ''): FieldProblem[] {
  return errors.flatMap((error) => {
    const field = parent ? `${parent}.${error.property}` : error.property;
    const own = error.constraints ? [{ field, problems: Object.values(error.constraints) }] : [];
    return [...own, ...flatten(error.children ?? [], field)];
  });
}

/**
 * The global ValidationPipe (ADR-0011, "pipes").
 *
 *  - whitelist: properties without a validation decorator are STRIPPED.
 *  - forbidNonWhitelisted: ...and their presence is an ERROR, so a client that
 *    sends `{ "role": "admin" }` to an endpoint that does not accept it is told
 *    no instead of being silently ignored (mass-assignment defence).
 *  - transform: payloads become real DTO class instances.
 */
export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => new BadRequestException({ details: flatten(errors) }),
  });
}

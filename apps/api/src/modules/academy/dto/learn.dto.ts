import { IsIn, IsObject, IsUUID } from 'class-validator';

export class ProgressDto {
  @IsIn(['viewed', 'understood'])
  action!: 'viewed' | 'understood';
}

export class SubmitAttemptDto {
  /** Chosen by the client (crypto.randomUUID()): the idempotency key. */
  @IsUUID()
  id!: string;

  @IsUUID()
  lessonVersionId!: string;

  /** Shape is checked by domain/scoring.ts#answerProblems (dynamic keys). */
  @IsObject()
  answers!: Record<string, unknown>;
}

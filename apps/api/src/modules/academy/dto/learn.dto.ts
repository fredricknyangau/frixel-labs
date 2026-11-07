import { IsIn, IsObject, IsString, IsUUID, MaxLength } from 'class-validator';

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

export class ReflectDto {
  @IsUUID() questionId!: string;
  @IsString() @MaxLength(4000) response!: string;
}
export class RateReflectionDto {
  @IsIn(['got_it', 'partly', 'not_yet']) selfRating!: 'got_it' | 'partly' | 'not_yet';
}

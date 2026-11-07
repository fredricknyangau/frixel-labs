import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

const LEVELS = ['new_to_tech', 'some_experience', 'working_developer'] as const;

export class UpdatePreferencesDto {
  @IsOptional() @IsBoolean() plainReading?: boolean;
  @IsOptional() @IsIn(['cream', 'graph']) paperTheme?: 'cream' | 'graph';
  @IsOptional() @IsString() @MaxLength(60) defaultMethodSlug?: string | null;
  @IsOptional() @IsIn([12, 25, 50]) focusMinutes?: 12 | 25 | 50;
  @IsOptional() @IsIn([3, 5, 10]) breakMinutes?: 3 | 5 | 10;
  @IsOptional() @IsInt() @Min(1) @Max(14) weeklySessionTarget?: number;
  @IsOptional() @IsIn(LEVELS) experienceLevel?: (typeof LEVELS)[number];
  @IsOptional() @IsBoolean() readAloudCode?: boolean;
}

export class OnboardingDto {
  @IsBoolean() plainReading!: boolean;
  @IsIn([12, 25, 50]) focusMinutes!: 12 | 25 | 50;
  @IsInt() @Min(1) @Max(14) weeklySessionTarget!: number;
  @IsIn(LEVELS) experienceLevel!: (typeof LEVELS)[number];
}

export class PlanSessionDto {
  @IsOptional() @IsUUID() lessonId?: string;
  @IsOptional() @IsString() @MaxLength(120) courseSlug?: string;
  @IsOptional() @IsString() @MaxLength(500) goalText?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsInt({ each: true }) @Min(0, { each: true }) @Max(50, { each: true }) outcomeKeys?: number[];
  @IsOptional() @IsInt() @IsIn([25, 50, 75]) plannedMinutes?: number;
  @IsOptional() @IsUUID() methodId?: string;
}

export class StartBlockDto {
  @IsIn(['focus', 'break']) kind!: 'focus' | 'break';
  @IsOptional() @IsInt() minutes?: number;
}

export class StartTrialDto { @IsUUID() methodId!: string; }
export class TrialFeedbackDto {
  @IsUUID() sessionId!: string;
  @IsIn(['helped', 'somewhat', 'not']) rating!: 'helped' | 'somewhat' | 'not';
}

export class JournalCreateDto {
  @IsOptional() @IsUUID() sessionId?: string;
  @IsOptional() @IsString() @MaxLength(2000) learned?: string;
  @IsOptional() @IsString() @MaxLength(2000) hard?: string;
  @IsOptional() @IsString() @MaxLength(2000) next?: string;
}
export class JournalUpdateDto {
  @IsOptional() @IsString() @MaxLength(2000) learned?: string;
  @IsOptional() @IsString() @MaxLength(2000) hard?: string;
  @IsOptional() @IsString() @MaxLength(2000) next?: string;
}
export class DeleteQueryDto {
  @IsOptional() @Type(() => String) @IsIn(['true', 'false']) permanent?: 'true' | 'false';
}

export class ReviewResultDto { @IsArray() @ArrayMaxSize(10) @IsUUID(undefined, { each: true }) optionIds!: string[]; }
export class ReviewRetryDto { @IsArray() @ArrayMaxSize(10) @IsUUID(undefined, { each: true }) optionIds!: string[]; @IsOptional() @IsBoolean() showAnswer?: boolean; }
export class TwigDto {
  @IsUUID() lessonId!: string;
  @IsString() @MaxLength(140) text!: string;
}
export class SetupStepDto {
  @IsString() @Matches(/^[a-z0-9][a-z0-9-]{0,59}$/) stepKey!: string;
  @IsBoolean() done!: boolean;
}

export class NoteDto { @IsString() @MinLength(1) @MaxLength(280) text!: string; }
export class ClarityDto { @IsInt() @Min(1) @Max(5) rating!: number; }
export class FeedbackDto {
  @IsString() @MinLength(1) @MaxLength(2000) text!: string;
  /** The learner-app path the card was used on: printable ASCII, no spaces, starts with "/". */
  @IsOptional() @IsString() @Matches(/^\/[\x21-\x7E]{0,199}$/) page?: string;
}

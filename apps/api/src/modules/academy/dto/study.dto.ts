import { Transform, Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength, ValidateIf, ValidateNested } from 'class-validator';
import { BREAK_RANGE, FOCUS_RANGE, SESSION_RANGE, WEEKLY_TARGET_RANGE, rangeMessage } from '../domain/study.js';

const LEVELS = ['new_to_tech', 'some_experience', 'working_developer'] as const;

export class UpdatePreferencesDto {
  @IsOptional() @IsBoolean() plainReading?: boolean;
  @IsOptional() @IsIn(['cream', 'graph']) paperTheme?: 'cream' | 'graph';
  @IsOptional() @IsString() @MaxLength(60) defaultMethodSlug?: string | null;
  @IsOptional() @IsInt() @Min(FOCUS_RANGE.min, { message: `focusMinutes ${rangeMessage(FOCUS_RANGE)}` }) @Max(FOCUS_RANGE.max, { message: `focusMinutes ${rangeMessage(FOCUS_RANGE)}` }) focusMinutes?: number;
  @IsOptional() @IsInt() @Min(BREAK_RANGE.min, { message: `breakMinutes ${rangeMessage(BREAK_RANGE)}` }) @Max(BREAK_RANGE.max, { message: `breakMinutes ${rangeMessage(BREAK_RANGE)}` }) breakMinutes?: number;
  /** 1-28, or null for "No target". */
  @IsOptional() @IsInt() @Min(WEEKLY_TARGET_RANGE.min) @Max(WEEKLY_TARGET_RANGE.max) weeklySessionTarget?: number | null;
  @IsOptional() @IsIn(LEVELS) experienceLevel?: (typeof LEVELS)[number];
  @IsOptional() @IsBoolean() readAloudCode?: boolean;
}

/**
 * Onboarding keeps two questions (slice E6): how much the learner has built (routes them) and what they want to be able to do
 * (stored as their learning goal). Everything else has a sensible default and lives in the profile; fields left out are not
 * touched, so existing learners keep the answers they already saved.
 */
export class OnboardingDto {
  @IsIn(LEVELS) experienceLevel!: (typeof LEVELS)[number];
  @IsOptional() @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value)) @IsString() @MaxLength(280) learningGoal?: string;
  @IsOptional() @IsBoolean() plainReading?: boolean;
  @IsOptional() @IsInt() @Min(FOCUS_RANGE.min, { message: `focusMinutes ${rangeMessage(FOCUS_RANGE)}` }) @Max(FOCUS_RANGE.max, { message: `focusMinutes ${rangeMessage(FOCUS_RANGE)}` }) focusMinutes?: number;
  /** 1-28, null for "No target"; left out keeps the default. */
  @IsOptional() @IsInt() @Min(WEEKLY_TARGET_RANGE.min) @Max(WEEKLY_TARGET_RANGE.max) weeklySessionTarget?: number | null;
}

export class PlanSessionDto {
  @IsOptional() @IsUUID() lessonId?: string;
  @IsOptional() @IsString() @MaxLength(120) courseSlug?: string;
  @IsOptional() @IsString() @MaxLength(500) goalText?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsInt({ each: true }) @Min(0, { each: true }) @Max(50, { each: true }) outcomeKeys?: number[];
  @IsOptional() @IsInt() @Min(SESSION_RANGE.min) @Max(SESSION_RANGE.max) plannedMinutes?: number;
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
/** Body of POST /me/sessions/:id/complete. `understood`: the Reflect step's "I could explain this to someone" box. */
export class CompleteSessionDto { @IsOptional() @IsBoolean() understood?: boolean; }
export class ClarityDto { @IsInt() @Min(1) @Max(5) rating!: number; }
export class FeedbackDto {
  @IsString() @MinLength(1) @MaxLength(2000) text!: string;
  /** The learner-app path the card was used on: printable ASCII, no spaces, starts with "/". */
  @IsOptional() @IsString() @Matches(/^\/[\x21-\x7E]{0,199}$/) page?: string;
}

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
export const SITUATIONS = ['student', 'employed_in_tech', 'employed_other', 'self_employed', 'looking_for_work', 'other'] as const;
/** Validate a link only when it is set: undefined, null and '' (clear) skip the rules. */
const isSetLink = (_o: unknown, v: unknown) => v !== undefined && v !== null && v !== '';
const HTTPS = /^https:\/\/[^\s]+$/;

export class ProfileLinksDto {
  @ValidateIf(isSetLink) @Transform(trim) @IsString() @MaxLength(200) @Matches(HTTPS, { message: 'must be an https:// link' }) github?: string | null;
  @ValidateIf(isSetLink) @Transform(trim) @IsString() @MaxLength(200) @Matches(HTTPS, { message: 'must be an https:// link' }) linkedin?: string | null;
  @ValidateIf(isSetLink) @Transform(trim) @IsString() @MaxLength(200) @Matches(HTTPS, { message: 'must be an https:// link' }) website?: string | null;
}

/** Every field is optional (PATCH). An empty string clears a text or link field; `situation` and links accept null. */
export class UpdateProfileDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(280) bio?: string;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(280) learningGoal?: string;
  @IsOptional() @IsIn([...SITUATIONS]) situation?: (typeof SITUATIONS)[number] | null;
  @IsOptional() @Transform(trim) @IsString() @MaxLength(80) location?: string;
  @IsOptional() @ValidateNested() @Type(() => ProfileLinksDto) links?: ProfileLinksDto;
  @IsOptional() @IsString() @MaxLength(64) timeZone?: string;
}

export class StudyWindowDto {
  @IsInt() @Min(0) @Max(6) weekday!: number;
  @IsString() @MaxLength(5) start!: string;
  @IsString() @MaxLength(5) end!: string;
}
export class PutStudyWindowsDto {
  @IsArray() @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => StudyWindowDto) windows!: StudyWindowDto[];
}

export class FeedbackListQueryDto {
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

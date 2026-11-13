import { Transform } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsEmail, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/** Every destructive or access-changing action carries the reason the admin typed (it goes into the audit row). */
export class ReasonDto {
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(500) reason!: string;
}

export class DecideRequestDto extends ReasonDto {
  @IsIn(['approve', 'reject']) decision!: 'approve' | 'reject';
  /** Optional override of the course the applicant asked for (approve only). */
  @IsOptional() @IsString() @Matches(/^[a-z0-9][a-z0-9-]{0,79}$/) courseSlug?: string;
}

export class CreateInviteDto extends ReasonDto {
  @Transform(trim) @IsEmail() @MaxLength(254) email!: string;
  @IsOptional() @IsString() @Matches(/^[a-z0-9][a-z0-9-]{0,79}$/) courseSlug?: string;
}

export class RequestsQueryDto {
  @IsOptional() @IsIn(['pending', 'approved', 'rejected', 'decided', 'all']) status?: 'pending' | 'approved' | 'rejected' | 'decided' | 'all';
  @IsOptional() @Transform(trim) @IsString() @MaxLength(100) search?: string;
  @IsOptional() @Matches(/^\d{1,3}$/, { message: 'limit must be 1-100' }) limit?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

export class InvitesQueryDto {
  @IsOptional() @IsIn(['open', 'used', 'expired', 'revoked', 'all']) status?: 'open' | 'used' | 'expired' | 'revoked' | 'all';
}

const slugPattern = /^[a-z0-9][a-z0-9-]{0,79}$/;

export class LearnersQueryDto {
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @IsOptional() @IsIn(['active', 'disabled']) status?: 'active' | 'disabled';
  @IsOptional() @Matches(/^\d{1,3}$/, { message: 'limit must be 1-100' }) limit?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

export class LearnerAccessDto extends ReasonDto {
  @IsIn(['grant', 'revoke']) action!: 'grant' | 'revoke';
  @IsString() @Matches(slugPattern) courseSlug!: string;
}

/** Batch decision (api-contract section 4): 1..50 unique ids; reject needs a reason, approve may omit it. */
export class BatchDecisionDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ArrayUnique() @IsUUID('all', { each: true }) ids!: string[];
  @IsIn(['approve', 'reject']) decision!: 'approve' | 'reject';
  @ValidateIf((o: BatchDecisionDto) => o.decision === 'reject' || o.reason !== undefined)
  @Transform(trim) @IsString() @MinLength(1) @MaxLength(500)
  reason?: string;
}

/** GET /admin/search?q= (api-contract section 6). */
export class SearchQueryDto {
  @Transform(trim) @IsString() @MinLength(2) @MaxLength(64) q!: string;
}

/** GET /admin/academy/courses/:slug/enrolments */
export class EnrolmentsQueryDto {
  @IsOptional() @IsIn(['active', 'revoked', 'all']) status?: 'active' | 'revoked' | 'all';
  @IsOptional() @Matches(/^\d{1,3}$/, { message: 'limit must be 1-100' }) limit?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

/** GET /admin/academy/publish-runs */
export class PublishRunsQueryDto {
  @IsOptional() @Matches(/^\d{1,3}$/, { message: 'limit must be 1-100' }) limit?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** GET /admin/academy/insights/lessons */
export class LessonInsightsQueryDto {
  @IsString() @Matches(slugPattern) course!: string;
  @IsOptional() @Matches(DAY, { message: 'from must be YYYY-MM-DD' }) from?: string;
  @IsOptional() @Matches(DAY, { message: 'to must be YYYY-MM-DD' }) to?: string;
}

/** GET /admin/academy/insights/questions */
export class QuestionInsightsQueryDto {
  @IsString() @Matches(slugPattern) course!: string;
  @IsOptional() @Matches(/^\d{1,2}$/, { message: 'limit must be 1-25' }) limit?: string;
}

/** GET /admin/academy/feedback */
export class FeedbackQueryDto {
  @IsOptional() @IsIn(['new', 'planned', 'done', 'wont_do', 'all']) status?: 'new' | 'planned' | 'done' | 'wont_do' | 'all';
  @IsOptional() @Matches(/^\d{1,3}$/, { message: 'limit must be 1-100' }) limit?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

/** POST /admin/academy/feedback/:id/triage */
export class TriageDto {
  @IsIn(['new', 'planned', 'done', 'wont_do']) status!: 'new' | 'planned' | 'done' | 'wont_do';
  @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) note?: string;
}

/** GET /admin/academy/portfolios */
export class PortfoliosQueryDto {
  @IsOptional() @IsIn(['public', 'hidden', 'all']) state?: 'public' | 'hidden' | 'all';
  @IsOptional() @Matches(/^\d{1,3}$/, { message: 'limit must be 1-100' }) limit?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

/** GET /admin/academy/capstones/:slug/projects */
export class CapstoneProjectsQueryDto {
  @IsOptional() @Matches(/^\d{1,3}$/, { message: 'limit must be 1-100' }) limit?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

/** GET /admin/people */
export class PeopleQueryDto {
  @IsOptional() @Transform(trim) @IsString() @MaxLength(100) search?: string;
  @IsOptional() @IsIn(['learner', 'instructor', 'admin']) role?: 'learner' | 'instructor' | 'admin';
  @IsOptional() @IsIn(['active', 'disabled']) status?: 'active' | 'disabled';
  @IsOptional() @Matches(/^\d{1,3}$/, { message: 'limit must be 1-100' }) limit?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

/** POST /admin/people/:id/erase: the typed address is compared on the server and never echoed. */
export class EraseDto extends ReasonDto {
  @Transform(trim) @IsString() @MinLength(3) @MaxLength(254) confirm_email!: string;
}

/** GET /admin/access-requests/export */
export class ExportRequestsQueryDto {
  @IsOptional() @IsIn(['pending', 'approved', 'rejected', 'decided', 'all']) status?: 'pending' | 'approved' | 'rejected' | 'decided' | 'all';
  @IsOptional() @Transform(trim) @IsString() @MaxLength(100) search?: string;
  @IsOptional() @IsIn(['true', 'false']) include_emails?: 'true' | 'false';
}

export class MessagesQueryDto {
  @IsOptional() @IsIn(['pending', 'sending', 'sent', 'dead', 'all']) status?: 'pending' | 'sending' | 'sent' | 'dead' | 'all';
  @IsOptional() @Matches(/^\d{1,3}$/, { message: 'limit must be 1-100' }) limit?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

export class TestMessageDto {
  @IsIn(['email', 'telegram']) channel!: 'email' | 'telegram';
}

export class LeadsQueryDto {
  @IsOptional() @IsIn(['new', 'contacted', 'closed', 'all']) status?: 'new' | 'contacted' | 'closed' | 'all';
  @IsOptional() @Transform(trim) @IsString() @MaxLength(100) search?: string;
  @IsOptional() @Matches(/^\d{1,3}$/, { message: 'limit must be 1-100' }) limit?: string;
  @IsOptional() @IsString() @MaxLength(200) cursor?: string;
}

export class LeadStatusDto {
  @IsIn(['new', 'contacted', 'closed']) status!: 'new' | 'contacted' | 'closed';
  /** Staff note, kept on the lead (not in the audit row). */
  @IsOptional() @Transform(trim) @IsString() @MaxLength(1000) note?: string;
}

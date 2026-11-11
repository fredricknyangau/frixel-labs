import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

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

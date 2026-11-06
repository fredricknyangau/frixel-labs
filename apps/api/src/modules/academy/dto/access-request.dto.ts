import { IsBoolean, IsEmail, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class AccessRequestDto {
  @IsString() @MinLength(1) @MaxLength(120) name!: string;
  @IsEmail() @MaxLength(254) email!: string;
  @IsOptional() @IsString() @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/) @MaxLength(80) courseSlug?: string;
  @IsIn(['new_to_tech', 'some_experience', 'working_developer']) experienceLevel!: string;
  @IsIn(['1-3', '4-7', '8-14', '15+']) hoursPerWeek!: string;
  @IsIn(['phone', 'laptop', 'both']) device!: string;
  @IsString() @MaxLength(500) motivation!: string;
  @IsBoolean() consent!: boolean;
  /** Honeypot. Hidden in the form; bots fill it. */
  @IsOptional() @IsString() @MaxLength(200) website?: string;
}

import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

/**
 * DTOs describe the shape of untrusted request bodies. The global
 * ValidationPipe (whitelist + forbidNonWhitelisted) rejects anything not
 * declared here, so a client cannot smuggle extra fields in.
 */
export class AcceptInviteDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  displayName!: string;

  /** Length is checked here; the fuller policy lives in domain/password-policy.ts. */
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;
}

export class LoginDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}

/** Display name: 1-80 characters after trimming, no control characters. */
export class UpdateAccountDto {
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  @Matches(/^[^\p{Cc}]+$/u, { message: 'must not contain control characters' })
  displayName!: string;
}

/** Lengths are bounded here; the fuller policy for the NEW password lives in domain/password-policy.ts. */
export class ChangePasswordDto {
  @IsString() @MinLength(1) @MaxLength(128) currentPassword!: string;
  @IsString() @MaxLength(128) newPassword!: string;
}

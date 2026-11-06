import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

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

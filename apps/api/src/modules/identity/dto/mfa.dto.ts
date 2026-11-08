import { IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class BeginEnrolDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;

  /** The single-use code an operator issued for this person (CLI). */
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/, { message: 'enrolmentToken must be the 43-character code you were given' })
  enrolmentToken!: string;
}

export class ConfirmEnrolDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'code must be 6 digits' })
  code!: string;

  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/, { message: 'enrolmentToken must be the 43-character code you were given' })
  enrolmentToken!: string;
}

export class TotpCodeDto {
  @IsString()
  @Matches(/^\d{6}$/, { message: 'code must be 6 digits' })
  code!: string;
}

export class VerifyMfaDto {
  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/, { message: 'code must be 6 digits' })
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  recoveryCode?: string;
}

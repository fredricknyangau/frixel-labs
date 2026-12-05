import { IsEmail, IsIn, MaxLength } from 'class-validator';
import { ReasonDto } from './onboarding.dto.js';

export class ChangeRoleDto extends ReasonDto {
  @IsIn(['instructor', 'admin']) role!: 'instructor' | 'admin';
  @IsIn(['add', 'remove']) action!: 'add' | 'remove';
}

export class SetStatusDto extends ReasonDto {
  @IsIn(['active', 'disabled']) status!: 'active' | 'disabled';
}

export class CreateStaffInviteDto extends ReasonDto {
  @IsEmail() @MaxLength(254) email!: string;
  @IsIn(['instructor', 'admin']) role!: 'instructor' | 'admin';
}

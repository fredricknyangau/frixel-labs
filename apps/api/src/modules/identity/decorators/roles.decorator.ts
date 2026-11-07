import { SetMetadata } from '@nestjs/common';
import type { Role } from '../domain/roles.js';

export const ROLES_KEY = 'frixel:roles';

/** `@Roles('instructor', 'admin')`: caller needs ANY of these roles. Used with RolesGuard. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

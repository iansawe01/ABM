import { SetMetadata } from '@nestjs/common';
import { AccountRole } from '../database/entities/account.entity';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: AccountRole[]): MethodDecorator =>
  SetMetadata(ROLES_KEY, roles);

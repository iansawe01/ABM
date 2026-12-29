import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Request } from 'express';
import { AccountEntity } from '../database/entities/account.entity';

interface AuthenticatedRequest extends Request {
  user: AccountEntity;
}

export const CurrentAccount = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AccountEntity => {
    const request = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>();
    return request.user;
  },
);

import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { AuthUser } from './roles';

// Pulls the AuthUser attached by JwtStrategy off the request.
export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user;
  },
);

import {
  CanActivate,
  ExecutionContext,
  Injectable,
  SetMetadata,
  applyDecorators,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';

// Shape of the JWT payload attached to the request by JwtStrategy.
export interface AuthUser {
  id: string;
  role: Role;
  storeId: string | null;
}

const ROLES_KEY = 'roles';

// Reads the roles set by @Auth(...) and checks the authenticated user's
// role against them. No roles listed means any authenticated user passes.
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!roles || roles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user: AuthUser = request.user;
    return !!user && roles.includes(user.role);
  }
}

// Marks a route as requiring a valid JWT, optionally restricted to the
// given roles. Usage: @Auth() for any logged-in user, @Auth('ADMIN') to
// restrict to admins.
export function Auth(...roles: Role[]) {
  return applyDecorators(
    SetMetadata(ROLES_KEY, roles),
    UseGuards(AuthGuard('jwt'), RolesGuard),
  );
}

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/roles';

interface JwtPayload {
  sub: string;
  role: AuthUser['role'];
  storeId: AuthUser['storeId'];
  tv: number;
}

// Validates the bearer token on protected routes and maps its payload to
// the AuthUser shape attached to request.user.
//
// This hits the database on every authenticated request — a deliberate
// tradeoff. Without it, a token is valid until its natural 30-day expiry
// no matter what happens to the account afterward: deactivating a staff
// member, for instance, would block new logins but do nothing about a
// token they already hold. Comparing the token's `tv` claim against the
// user's current tokenVersion closes that gap: deactivating an account
// bumps tokenVersion, which immediately invalidates every token issued
// before that point. The extra query is the right cost for that, given
// this handles real money and real staff access.
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET ?? 'change-me',
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { isActive: true, tokenVersion: true },
    });

    if (!user || !user.isActive || user.tokenVersion !== payload.tv) {
      throw new UnauthorizedException('Session is no longer valid — please log in again');
    }

    return {
      id: payload.sub,
      role: payload.role,
      storeId: payload.storeId,
    };
  }
}

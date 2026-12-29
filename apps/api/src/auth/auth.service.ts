import {
  BadRequestException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { FirebaseService } from './firebase.service';

const OTP_RESEND_GAP_MS = 30 * 1000;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const STAFF_CODE_TTL_MS = 15 * 60 * 1000;

function hashCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

// Phone + OTP login. Firebase sends and checks the codes once it is set up
// (see FirebaseService). Until then codes are made here, and since nothing
// texts them, they are logged instead in non-production environments.
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private firebase: FirebaseService,
  ) {}

  async requestOtp(phone: string): Promise<{ sent: true; devCode?: string }> {
    // With Firebase on, this would be a way around it: the code can come back
    // in the response, which lets anyone log in as any number.
    if (this.firebase.webConfig()) {
      throw new BadRequestException('Please update the app to log in');
    }

    const last = await this.prisma.otpCode.findFirst({
      where: { phone },
      orderBy: { createdAt: 'desc' },
    });

    if (last && Date.now() - last.createdAt.getTime() < OTP_RESEND_GAP_MS) {
      throw new BadRequestException('Please wait before requesting another OTP');
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');

    await this.prisma.otpCode.create({
      data: {
        phone,
        codeHash: hashCode(code),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
    });

    // Nothing texts this code. Until Firebase is set up,
    // log the code AND hand it back in the response so logins are usable
    // without a real SMS provider — whoever's running the frontend app
    // sees it right on the "enter code" screen. Gated behind its own flag
    // (not NODE_ENV) so a staging/early-access deployment can turn this on
    // deliberately without it silently following "production" mode, and
    // so turning it back off later is one env var, not a mode switch.
    if (process.env.NODE_ENV !== 'production' || process.env.SHOW_OTP_IN_RESPONSE === 'true') {
      this.logger.warn(`OTP for ${phone}: ${code}`);
      return { sent: true, devCode: code };
    }

    return { sent: true };
  }

  async verifyOtp(phone: string, code: string): Promise<{ token: string; user: any }> {
    const otp = await this.prisma.otpCode.findFirst({
      where: { phone, consumed: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
    });

    if (!otp) {
      throw new UnauthorizedException('OTP expired or not found, request a new one');
    }

    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw new UnauthorizedException('Too many attempts, request a new OTP');
    }

    if (otp.codeHash !== hashCode(code)) {
      await this.prisma.otpCode.update({
        where: { id: otp.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Incorrect OTP');
    }

    await this.prisma.otpCode.update({
      where: { id: otp.id },
      data: { consumed: true },
    });

    return this.login(phone);
  }

  async loginWithFirebase(idToken: string) {
    return this.login(await this.firebase.verifiedPhone(idToken));
  }

  // A one-time code the admin reads out to a cashier. The POS can't use
  // Firebase, which only works on a website or in a phone app.
  async createStaffCode(phone: string) {
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const expiresAt = new Date(Date.now() + STAFF_CODE_TTL_MS);
    await this.prisma.otpCode.create({ data: { phone, codeHash: hashCode(code), expiresAt } });
    return { phone, code, expiresAt };
  }

  private async login(phone: string): Promise<{ token: string; user: any }> {
    const user = await this.prisma.user.upsert({
      where: { phone },
      update: {},
      create: { phone },
    });

    if (!user.isActive) {
      throw new UnauthorizedException('Account is disabled');
    }

    const token = this.jwt.sign({
      sub: user.id,
      role: user.role,
      storeId: user.storeId,
      tv: user.tokenVersion,
    });

    return { token, user };
  }
}

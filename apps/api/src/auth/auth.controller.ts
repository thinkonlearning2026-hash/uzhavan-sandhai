import { Body, Controller, Get, Patch, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { Auth, AuthUser } from '../common/roles';
import { RequestOtpDto, VerifyOtpDto, UpdateProfileDto, RegisterPushTokenDto } from './dto';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private prisma: PrismaService,
  ) {}

  // Per-phone cooldown lives in AuthService; this is the per-IP cap on top
  // of it, so one IP can't spam OTP creation across many different phone
  // numbers (SMS-cost abuse once a real provider is wired in).
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('otp/request')
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto.phone);
  }

  // Stricter than otp/request: this is the endpoint an attacker would
  // actually use to brute-force a 6-digit code.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('otp/verify')
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto.phone, dto.code);
  }

  @Auth()
  @Get('me')
  me(@Req() req: { user: AuthUser }) {
    return this.prisma.user.findUnique({ where: { id: req.user.id } });
  }

  @Auth()
  @Patch('me')
  updateMe(@Req() req: { user: AuthUser }, @Body() dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: req.user.id },
      data: dto,
    });
  }

  // Saves this device's Expo push token so order-status updates can reach
  // it (confirmed/packed/out for delivery/delivered) — see where it's used
  // in orders.service.ts's updateStatus.
  @Auth()
  @Patch('me/push-token')
  async registerPushToken(@Req() req: { user: AuthUser }, @Body() dto: RegisterPushTokenDto) {
    await this.prisma.user.update({
      where: { id: req.user.id },
      data: { pushToken: dto.pushToken },
    });
    return { ok: true };
  }
}

import { BadRequestException, Body, Controller, Delete, Get, Patch, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { FirebaseService } from './firebase.service';
import { PrismaService } from '../prisma/prisma.service';
import { Auth, AuthUser } from '../common/roles';
import { FirebaseLoginDto, RequestOtpDto, VerifyOtpDto, UpdateProfileDto, RegisterPushTokenDto } from './dto';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private firebase: FirebaseService,
    private prisma: PrismaService,
  ) {}

  // Tells a login page how to log people in: through Firebase when it is set
  // up on this server, otherwise with our own codes.
  @Get('login-method')
  loginMethod() {
    return { firebase: this.firebase.webConfig() };
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('firebase')
  firebaseLogin(@Body() dto: FirebaseLoginDto) {
    return this.authService.loginWithFirebase(dto.idToken);
  }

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

  // Lets a customer delete their account from inside the app, which both app
  // stores require. Their bills stay, because the shop's accounts need them,
  // but nothing on them points to a person any more, and the phone number
  // is free to sign up again. Staff accounts are managed by the admin.
  @Auth('CUSTOMER')
  @Delete('me')
  async deleteMe(@Req() req: { user: AuthUser }) {
    const id = req.user.id;
    await this.prisma.$transaction(async (tx) => {
      const active = await tx.order.count({
        where: { customerId: id, status: { notIn: ['DELIVERED', 'CANCELLED'] } },
      });
      if (active > 0) {
        throw new BadRequestException(
          'You have an order in progress. You can delete your account once it is delivered or cancelled.',
        );
      }
      const { phone } = await tx.user.findUniqueOrThrow({ where: { id } });
      await tx.address.deleteMany({ where: { userId: id } });
      await tx.wishlistItem.deleteMany({ where: { userId: id } });
      await tx.otpCode.deleteMany({ where: { phone } });
      await tx.user.update({
        where: { id },
        data: {
          phone: `deleted-${id}`,
          name: 'Deleted customer',
          email: null,
          address: null,
          pushToken: null,
          isActive: false,
          tokenVersion: { increment: 1 },
        },
      });
    });
    return { deleted: true };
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

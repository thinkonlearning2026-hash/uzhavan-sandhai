import { Body, Controller, Get, Patch, Post, Req } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { Auth, AuthUser } from '../common/roles';
import { RequestOtpDto, VerifyOtpDto, UpdateProfileDto } from './dto';

@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private prisma: PrismaService,
  ) {}

  @Post('otp/request')
  requestOtp(@Body() dto: RequestOtpDto) {
    return this.authService.requestOtp(dto.phone);
  }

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
}

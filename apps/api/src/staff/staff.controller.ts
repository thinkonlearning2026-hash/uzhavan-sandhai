import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from '../auth/auth.service';
import { Auth, AuthUser } from '../common/roles';
import { CreateStaffDto, UpdateStaffDto } from './dto';

// Admin-only management of STAFF and BILLING accounts for a store. Riders
// and customers are managed on their own screens (RidersController,
// nowhere respectively) — this is specifically the counter/back-office
// staff roster.
@Auth('ADMIN')
@Controller('staff')
export class StaffController {
  constructor(
    private prisma: PrismaService,
    private auth: AuthService,
  ) {}

  @Get()
  list(@Query('storeId') storeId: string) {
    if (!storeId) throw new BadRequestException('storeId is required');
    return this.prisma.user.findMany({
      where: { storeId, role: { in: ['STAFF', 'BILLING'] } },
      select: { id: true, name: true, phone: true, role: true, isActive: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  async create(@Body() dto: CreateStaffDto) {
    const user = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (!user) {
      throw new BadRequestException(
        `No account yet for ${dto.phone}. Ask them to log in once (phone + OTP) on any app — ` +
          'that creates their account. Then try again.',
      );
    }
    if (user.role === dto.role && user.storeId === dto.storeId) {
      throw new BadRequestException('This person already has that role at this store');
    }
    return this.prisma.user.update({
      where: { id: user.id },
      data: {
        role: dto.role,
        storeId: dto.storeId,
        ...(dto.name?.trim() && { name: dto.name.trim() }),
      },
      select: { id: true, name: true, phone: true, role: true, isActive: true },
    });
  }

  // A code for logging in to the POS. Only for this shop's counter accounts,
  // or for the admin who is asking.
  @Post(':id/login-code')
  async loginCode(@Param('id') id: string, @Req() req: { user: AuthUser }) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    const allowed = user && (user.id === req.user.id || ['STAFF', 'BILLING'].includes(user.role));
    if (!allowed) throw new BadRequestException('Not a staff account');
    if (!user.isActive) throw new BadRequestException('This account is inactive');
    return this.auth.createStaffCode(user.phone);
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateStaffDto) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user || !['STAFF', 'BILLING'].includes(user.role)) {
      throw new BadRequestException('Not a staff account');
    }
    // Deactivating revokes any token they're already carrying, not just
    // future logins — see the comment on JwtStrategy for why this matters.
    const isDeactivating = dto.isActive === false && user.isActive;
    return this.prisma.user.update({
      where: { id },
      data: { ...dto, ...(isDeactivating && { tokenVersion: { increment: 1 } }) },
      select: { id: true, name: true, phone: true, role: true, isActive: true },
    });
  }
}

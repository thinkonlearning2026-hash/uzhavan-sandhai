import { BadRequestException, Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { CreateRiderDto, RiderOnlineDto } from './dto';

@Controller('riders')
export class RidersController {
  constructor(private prisma: PrismaService) {}

  // Promotes an existing user account to a delivery rider at a store. The
  // person has to have logged in via OTP at least once already (on any app)
  // so their User row exists — the admin identifies them by phone number,
  // not an opaque userId, which they'd have no way to know.
  @Auth('ADMIN')
  @Post()
  create(@Body() dto: CreateRiderDto) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { phone: dto.phone } });
      if (!user) {
        throw new BadRequestException(
          `No account yet for ${dto.phone}. Ask them to open the Delivery app and log in with ` +
            'their phone number (enter the OTP they receive) — that creates their account. Then try again.',
        );
      }
      const existing = await tx.rider.findUnique({ where: { userId: user.id } });
      if (existing) {
        throw new BadRequestException('This person is already a rider');
      }
      await tx.user.update({
        where: { id: user.id },
        data: {
          role: 'RIDER',
          storeId: dto.storeId,
          ...(dto.name?.trim() && { name: dto.name.trim() }),
        },
      });
      return tx.rider.create({
        data: { userId: user.id, storeId: dto.storeId, vehicle: dto.vehicle },
        include: { user: { select: { name: true, phone: true } } },
      });
    });
  }

  @Auth('ADMIN', 'STAFF')
  @Get()
  list(@CurrentUser() user: AuthUser, @Query('storeId') storeId?: string) {
    const id = user.role === 'ADMIN' ? storeId : user.storeId;
    if (!id) throw new BadRequestException('storeId is required');
    return this.prisma.rider.findMany({
      where: { storeId: id },
      include: { user: { select: { name: true, phone: true } } },
    });
  }

  // A rider's own current status, so the app can restore the online/offline
  // toggle and last-known location after a reload or re-login instead of
  // always starting back at "offline".
  @Auth('RIDER')
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.prisma.rider.findUniqueOrThrow({ where: { userId: user.id } });
  }

  // A rider toggling their own online/offline status and pinging location.
  @Auth('RIDER')
  @Patch('me/online')
  async setOnline(@CurrentUser() user: AuthUser, @Body() dto: RiderOnlineDto) {
    const rider = await this.prisma.rider.findUniqueOrThrow({ where: { userId: user.id } });
    return this.prisma.rider.update({
      where: { id: rider.id },
      data: {
        isOnline: dto.online,
        ...(dto.lat != null && { lat: dto.lat }),
        ...(dto.lng != null && { lng: dto.lng }),
      },
    });
  }

  // Deliveries currently assigned to this rider, awaiting pickup or in transit.
  @Auth('RIDER')
  @Get('me/deliveries')
  async myDeliveries(@CurrentUser() user: AuthUser) {
    const rider = await this.prisma.rider.findUniqueOrThrow({ where: { userId: user.id } });
    return this.prisma.delivery.findMany({
      where: { riderId: rider.id, order: { status: { in: ['PACKED', 'OUT_FOR_DELIVERY'] } } },
      include: {
        order: {
          include: {
            items: true,
            address: true,
            customer: { select: { name: true, phone: true } },
          },
        },
      },
    });
  }
}

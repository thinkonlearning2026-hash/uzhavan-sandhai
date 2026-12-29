import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { istDay, istRange } from '../common/ist';
import { PrismaService } from '../prisma/prisma.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { CreateRiderDto, RegisterPushTokenDto, RiderOnlineDto } from './dto';

// What a rider sees of a delivery. Never the OTP: the customer reads it out
// at the door, and that is the proof the order was handed over.
const RIDER_VIEW = {
  omit: { otp: true },
  include: {
    order: {
      include: {
        items: true,
        address: true,
        customer: { select: { name: true, phone: true } },
        store: { select: { name: true, phone: true } },
      },
    },
  },
} satisfies Prisma.DeliveryDefaultArgs;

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

  // Saves this device's Expo push token so a new-delivery notification can
  // actually reach it — called by the app right after it registers for
  // push notifications (needs a real device with the Expo push service
  // reachable; a push token obtained from a browser/web preview won't
  // receive anything).
  @Auth('RIDER')
  @Patch('me/push-token')
  async registerPushToken(@CurrentUser() user: AuthUser, @Body() dto: RegisterPushTokenDto) {
    const rider = await this.prisma.rider.findUniqueOrThrow({ where: { userId: user.id } });
    await this.prisma.rider.update({
      where: { id: rider.id },
      data: { pushToken: dto.pushToken },
    });
    return { ok: true };
  }

  // Deliveries currently assigned to this rider, awaiting pickup or in transit.
  @Auth('RIDER')
  @Get('me/deliveries')
  async myDeliveries(@CurrentUser() user: AuthUser) {
    const rider = await this.prisma.rider.findUniqueOrThrow({ where: { userId: user.id } });
    return this.prisma.delivery.findMany({
      where: { riderId: rider.id, order: { status: { in: ['PACKED', 'OUT_FOR_DELIVERY'] } } },
      ...RIDER_VIEW,
    });
  }

  // A rider's own past (delivered/cancelled) deliveries, for the app's
  // History tab — same shape as myDeliveries above, just the completed
  // ones instead of the still-active ones.
  @Auth('RIDER')
  @Get('me/history')
  async myHistory(@CurrentUser() user: AuthUser) {
    const rider = await this.prisma.rider.findUniqueOrThrow({ where: { userId: user.id } });
    return this.prisma.delivery.findMany({
      where: { riderId: rider.id, order: { status: { in: ['DELIVERED', 'CANCELLED'] } } },
      ...RIDER_VIEW,
      orderBy: { deliveredAt: 'desc' },
      take: 50,
    });
  }

  // Today's work, and the cash the rider has to hand over to the shop.
  @Auth('RIDER')
  @Get('me/today')
  async myToday(@CurrentUser() user: AuthUser) {
    const rider = await this.prisma.rider.findUniqueOrThrow({ where: { userId: user.id } });
    const day = istDay(new Date());
    const done = await this.prisma.delivery.findMany({
      where: {
        riderId: rider.id,
        deliveredAt: istRange(day, day),
        order: { status: 'DELIVERED' },
      },
      select: {
        order: { select: { payments: { where: { status: 'PAID' }, select: { method: true, amount: true } } } },
      },
    });
    const payments = done.flatMap((d) => d.order.payments);
    const collected = (method: string) =>
      payments.filter((p) => p.method === method).reduce((sum, p) => sum + p.amount, 0);
    return { delivered: done.length, cash: collected('CASH'), upi: collected('UPI_COD') };
  }

  // A single rider's full history for the admin's "tap a rider" detail
  // view — every order they've ever been assigned, plus the headline
  // numbers (delivered/cancelled counts, total collected) so the admin
  // doesn't have to add it up from the raw list themselves.
  @Auth('ADMIN', 'STAFF')
  @Get(':id')
  async detail(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const rider = await this.prisma.rider.findUnique({
      where: { id },
      include: { user: { select: { name: true, phone: true, createdAt: true } } },
    });
    if (!rider) throw new NotFoundException('Rider not found');
    if (user.role !== 'ADMIN' && rider.storeId !== user.storeId) {
      throw new ForbiddenException('Not your store');
    }

    const deliveries = await this.prisma.delivery.findMany({
      where: { riderId: rider.id },
      include: {
        order: {
          select: {
            id: true,
            number: true,
            status: true,
            total: true,
            paymentMethod: true,
            placedAt: true,
            customer: { select: { name: true, phone: true } },
          },
        },
      },
      orderBy: { assignedAt: 'desc' },
    });

    const delivered = deliveries.filter((d) => d.order.status === 'DELIVERED');
    const stats = {
      totalAssigned: deliveries.length,
      totalDelivered: delivered.length,
      totalCancelled: deliveries.filter((d) => d.order.status === 'CANCELLED').length,
      totalCollected: delivered.reduce((sum, d) => sum + d.order.total, 0),
    };

    return { rider, deliveries, stats };
  }
}

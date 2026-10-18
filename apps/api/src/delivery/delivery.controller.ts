import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Param,
  Post,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { DeliverDto } from './dto';

// The rider's own actions on a delivery already assigned to them. Admin/staff
// order status changes live in OrdersController; this is the rider-facing half.
@Auth('RIDER')
@Controller('deliveries')
export class DeliveryController {
  constructor(private prisma: PrismaService) {}

  @Post(':orderId/pickup')
  async pickup(@CurrentUser() user: AuthUser, @Param('orderId') orderId: string) {
    const rider = await this.prisma.rider.findUniqueOrThrow({ where: { userId: user.id } });
    const delivery = await this.prisma.delivery.findUnique({
      where: { orderId },
      include: { order: true },
    });
    if (!delivery || delivery.riderId !== rider.id) {
      throw new ForbiddenException('Not your delivery');
    }
    if (delivery.order.status !== 'PACKED') {
      throw new BadRequestException('Order is not ready for pickup yet');
    }

    await this.prisma.delivery.update({ where: { orderId }, data: { pickedUpAt: new Date() } });
    return this.prisma.order.update({ where: { id: orderId }, data: { status: 'OUT_FOR_DELIVERY' } });
  }

  @Post(':orderId/deliver')
  async deliver(
    @CurrentUser() user: AuthUser,
    @Param('orderId') orderId: string,
    @Body() dto: DeliverDto,
  ) {
    const rider = await this.prisma.rider.findUniqueOrThrow({ where: { userId: user.id } });
    const delivery = await this.prisma.delivery.findUnique({
      where: { orderId },
      include: { order: true },
    });
    if (!delivery || delivery.riderId !== rider.id) {
      throw new ForbiddenException('Not your delivery');
    }
    if (delivery.order.status !== 'OUT_FOR_DELIVERY') {
      throw new BadRequestException('Order is not out for delivery');
    }
    if (delivery.otp !== dto.otp) {
      throw new BadRequestException('Incorrect delivery OTP');
    }
    const isCod = delivery.order.paymentMethod === 'COD';
    if (isCod && !dto.collectedVia) {
      throw new BadRequestException('Select how you collected payment: cash or UPI/GPay');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.delivery.update({ where: { orderId }, data: { deliveredAt: new Date() } });
      const order = await tx.order.update({
        where: { id: orderId },
        data: {
          status: 'DELIVERED',
          ...(isCod && { paymentStatus: 'PAID' as const }),
        },
      });
      if (isCod) {
        await tx.payment.updateMany({
          where: { orderId },
          data: {
            status: 'PAID',
            method: dto.collectedVia === 'UPI' ? 'UPI_COD' : 'CASH',
          },
        });
      }
      return order;
    });
  }
}

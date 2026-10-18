import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Auth } from '../common/roles';
import { CreateCouponDto, UpdateCouponDto } from './dto';

@Controller('coupons')
export class CouponsController {
  constructor(private prisma: PrismaService) {}

  // Public (no login needed) — the launch banner in the customer app
  // shows whatever's currently live so a shopper sees the offer and its
  // code before they've even signed in.
  @Get('active')
  async active() {
    const now = new Date();
    const coupons = await this.prisma.coupon.findMany({
      where: { isActive: true, validFrom: { lte: now }, validTo: { gte: now } },
      orderBy: { validFrom: 'desc' },
    });
    // A coupon with a usage limit that's already been hit is "active" in
    // the data sense but can't actually be applied any more — not worth
    // advertising.
    return coupons.filter((c) => c.usageLimit == null || c.usedCount < c.usageLimit);
  }

  @Auth('ADMIN')
  @Get()
  list() {
    return this.prisma.coupon.findMany({ orderBy: { validFrom: 'desc' } });
  }

  @Auth('ADMIN')
  @Post()
  create(@Body() dto: CreateCouponDto) {
    return this.prisma.coupon.create({
      data: {
        ...dto,
        code: dto.code.toUpperCase(),
        validFrom: new Date(dto.validFrom),
        validTo: new Date(dto.validTo),
      },
    });
  }

  @Auth('ADMIN')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateCouponDto) {
    return this.prisma.coupon.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.validTo && { validTo: new Date(dto.validTo) }),
      },
    });
  }
}

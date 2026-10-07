import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Auth } from '../common/roles';
import { CreateCouponDto, UpdateCouponDto } from './dto';

// Admin-only: creating and editing coupon codes. Applying a coupon at
// checkout is handled inside OrdersService via validateCoupon().
@Auth('ADMIN')
@Controller('coupons')
export class CouponsController {
  constructor(private prisma: PrismaService) {}

  @Get()
  list() {
    return this.prisma.coupon.findMany({ orderBy: { validFrom: 'desc' } });
  }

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

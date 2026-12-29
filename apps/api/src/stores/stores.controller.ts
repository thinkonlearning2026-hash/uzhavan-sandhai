import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { LocationQuery, StoreDto, UpdateStoreDto } from './dto';
import { nearestServingStore } from './delivery-area';

@Controller('stores')
export class StoresController {
  constructor(private prisma: PrismaService) {}

  // Public: is a given lat/lng within range of an open store?
  @Get('serviceable')
  async serviceable(@Query() query: LocationQuery) {
    const stores = await this.prisma.store.findMany({ where: { isOpen: true } });

    const nearest = nearestServingStore(stores, query.lat, query.lng);

    if (!nearest) {
      return { serviceable: false };
    }

    return {
      serviceable: true,
      distanceKm: nearest.distanceKm,
      store: {
        id: nearest.store.id,
        name: nearest.store.name,
        address: nearest.store.address,
        phone: nearest.store.phone,
        freeDeliveryAboveAmount: nearest.store.freeDeliveryAboveAmount,
        flatDeliveryFee: nearest.store.flatDeliveryFee,
      },
    };
  }

  // Staff can sign in to the admin dashboard too, but only see their own store.
  @Auth('ADMIN', 'STAFF')
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.prisma.store.findMany({
      where: user.role === 'ADMIN' ? {} : { id: user.storeId ?? '' },
      orderBy: { name: 'asc' },
    });
  }

  @Auth('ADMIN')
  @Post()
  create(@Body() dto: StoreDto) {
    return this.prisma.store.create({ data: dto });
  }

  @Auth('ADMIN')
  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateStoreDto) {
    // Prisma's Json fields want Prisma.DbNull to clear a column to SQL
    // NULL — a plain `null` is reserved for storing the JSON literal
    // `null` as a value, so it's rejected by the generated types here.
    const { deliveryZone, ...rest } = dto;
    return this.prisma.store.update({
      where: { id },
      data: {
        ...rest,
        ...(deliveryZone !== undefined && {
          deliveryZone:
            deliveryZone === null
              ? Prisma.DbNull
              : (deliveryZone.map((p) => ({ lat: p.lat, lng: p.lng })) as Prisma.InputJsonValue),
        }),
      },
    });
  }
}

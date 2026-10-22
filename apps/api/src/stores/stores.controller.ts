import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { Auth } from '../common/roles';
import { LocationQuery, StoreDto, UpdateStoreDto } from './dto';

const EARTH_RADIUS_KM = 6371;

// Great-circle distance between two lat/lng points, in kilometres.
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

// Ray-casting point-in-polygon test, for the precise delivery-area
// boundary an admin traces on the map (as opposed to the radius-circle
// fallback below). `polygon` is an ordered ring of {lat,lng} vertices.
function pointInPolygon(lat: number, lng: number, polygon: { lat: number; lng: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].lng;
    const yi = polygon[i].lat;
    const xj = polygon[j].lng;
    const yj = polygon[j].lat;
    const intersects =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function isValidZone(zone: unknown): zone is { lat: number; lng: number }[] {
  return (
    Array.isArray(zone) &&
    zone.length >= 3 &&
    zone.every((p) => p && typeof p.lat === 'number' && typeof p.lng === 'number')
  );
}

@Controller('stores')
export class StoresController {
  constructor(private prisma: PrismaService) {}

  // Public: is a given lat/lng within range of an open store?
  @Get('serviceable')
  async serviceable(@Query() query: LocationQuery) {
    const stores = await this.prisma.store.findMany({ where: { isOpen: true } });

    let nearest: { store: (typeof stores)[number]; distanceKm: number } | null = null;

    for (const store of stores) {
      const d = distanceKm(query.lat, query.lng, store.lat, store.lng);
      const withinZone = isValidZone(store.deliveryZone)
        ? pointInPolygon(query.lat, query.lng, store.deliveryZone)
        : d <= store.serviceRadiusKm;
      if (withinZone && (!nearest || d < nearest.distanceKm)) {
        nearest = { store, distanceKm: d };
      }
    }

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
        freeDeliveryAboveAmount: nearest.store.freeDeliveryAboveAmount,
        flatDeliveryFee: nearest.store.flatDeliveryFee,
      },
    };
  }

  @Auth('ADMIN')
  @Get()
  list() {
    return this.prisma.store.findMany({ orderBy: { name: 'asc' } });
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

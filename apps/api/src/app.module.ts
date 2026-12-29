import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { StoresModule } from './stores/stores.module';
import { InventoryModule } from './inventory/inventory.module';
import { AddressesModule } from './addresses/addresses.module';
import { WishlistModule } from './wishlist/wishlist.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { CouponsModule } from './coupons/coupons.module';
import { RidersModule } from './riders/riders.module';
import { DeliveryModule } from './delivery/delivery.module';
import { ReturnsModule } from './returns/returns.module';
import { ShiftsModule } from './shifts/shifts.module';
import { StaffModule } from './staff/staff.module';
import { ReportsModule } from './reports/reports.module';
import { SalesModule } from './sales/sales.module';
import { UploadsModule } from './uploads/uploads.module';
import { BannersModule } from './banners/banners.module';
import { BroadcastsModule } from './broadcasts/broadcasts.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Global default: 100 requests per minute per IP. Individual routes
    // (notably OTP request/verify) set a stricter limit of their own via
    // @Throttle — see auth.controller.ts.
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 100 }],
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    CatalogModule,
    StoresModule,
    InventoryModule,
    AddressesModule,
    WishlistModule,
    OrdersModule,
    PaymentsModule,
    CouponsModule,
    RidersModule,
    DeliveryModule,
    ReturnsModule,
    ShiftsModule,
    StaffModule,
    ReportsModule,
    SalesModule,
    UploadsModule,
    BannersModule,
    BroadcastsModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}

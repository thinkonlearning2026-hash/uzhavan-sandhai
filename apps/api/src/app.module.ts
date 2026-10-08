import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { StoresModule } from './stores/stores.module';
import { InventoryModule } from './inventory/inventory.module';
import { AddressesModule } from './addresses/addresses.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { CouponsModule } from './coupons/coupons.module';
import { RidersModule } from './riders/riders.module';
import { DeliveryModule } from './delivery/delivery.module';
import { ReturnsModule } from './returns/returns.module';
import { ShiftsModule } from './shifts/shifts.module';
import { StaffModule } from './staff/staff.module';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    CatalogModule,
    StoresModule,
    InventoryModule,
    AddressesModule,
    OrdersModule,
    PaymentsModule,
    CouponsModule,
    RidersModule,
    DeliveryModule,
    ReturnsModule,
    ShiftsModule,
    StaffModule,
    ReportsModule,
  ],
})
export class AppModule {}

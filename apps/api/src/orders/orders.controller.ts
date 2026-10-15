import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import {
  AssignRiderDto,
  CreateOnlineOrderDto,
  CreatePosOrderDto,
  UpdateOrderStatusDto,
} from './dto';

@Controller()
export class OrdersController {
  constructor(private orders: OrdersService) {}

  // Any logged-in user can place an online order for themselves.
  @Auth()
  @Post('orders')
  createOnline(@CurrentUser() user: AuthUser, @Body() dto: CreateOnlineOrderDto) {
    return this.orders.createOnline(user, dto);
  }

  // Billed at the counter: admin, store staff, or a dedicated billing account.
  @Auth('ADMIN', 'STAFF', 'BILLING')
  @Post('pos/orders')
  createPos(@CurrentUser() user: AuthUser, @Body() dto: CreatePosOrderDto) {
    return this.orders.createPos(user, dto);
  }

  @Auth()
  @Get('orders')
  list(
    @CurrentUser() user: AuthUser,
    @Query('status') status?: string,
    @Query('storeId') storeId?: string,
  ) {
    return this.orders.list(user, { status, storeId });
  }

  @Auth()
  @Get('orders/:id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.orders.get(user, id);
  }

  @Auth()
  @Get('orders/:id/tracking')
  tracking(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.orders.tracking(user, id);
  }

  @Auth('ADMIN', 'STAFF')
  @Patch('orders/:id/status')
  updateStatus(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.orders.updateStatus(user, id, dto);
  }

  @Auth('ADMIN', 'STAFF')
  @Patch('orders/:id/assign-rider')
  assignRider(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: AssignRiderDto,
  ) {
    return this.orders.assignRider(user, id, dto.riderId);
  }
}

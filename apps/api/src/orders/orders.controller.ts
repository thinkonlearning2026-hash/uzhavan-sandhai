import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import {
  AssignRiderDto,
  CreateOnlineOrderDto,
  CreatePosOrderDto,
  QuoteDto,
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

  // Public, like the catalogue: a shopper sees the total before logging in.
  @Post('orders/quote')
  @HttpCode(200)
  quote(@Body() dto: QuoteDto) {
    return this.orders.quote(dto);
  }

  @Auth()
  @Post('orders/:id/cancel')
  @HttpCode(200)
  cancelOwn(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.orders.cancelOwn(user, id);
  }

  // Billed at the counter: admin, store staff, or a dedicated billing account.
  @Auth('ADMIN', 'STAFF', 'BILLING')
  @Post('pos/orders')
  createPos(@CurrentUser() user: AuthUser, @Body() dto: CreatePosOrderDto) {
    return this.orders.createPos(user, dto);
  }

  // Auto-fills a repeat customer's name in the POS as soon as their phone
  // number is entered, so the cashier doesn't have to ask every visit.
  @Auth('ADMIN', 'STAFF', 'BILLING')
  @Get('pos/customers/lookup')
  lookupCustomer(@Query('phone') phone: string) {
    return this.orders.lookupCustomer(phone);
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

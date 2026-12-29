import { Body, Controller, Delete, Get, Param, Post, Query } from '@nestjs/common';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { CreateExpenseDto, CreatePurchasesDto, CreateWastageDto, RangeQuery } from './dto';
import { SalesService } from './sales.service';

// The admin "Sales Management" screen: purchases, wastage and expenses are
// typed in; sales come from the bills; profit and stock follow from both.
@Auth('ADMIN', 'STAFF')
@Controller('sales')
export class SalesController {
  constructor(private sales: SalesService) {}

  @Get('overview')
  overview(@CurrentUser() user: AuthUser, @Query() q: RangeQuery) {
    return this.sales.overview(user, q);
  }

  @Get('stock')
  stock(@CurrentUser() user: AuthUser, @Query() q: RangeQuery) {
    return this.sales.stock(user, q);
  }

  @Get('purchases')
  purchases(@CurrentUser() user: AuthUser, @Query() q: RangeQuery) {
    return this.sales.listPurchases(user, q);
  }

  @Post('purchases')
  createPurchases(@CurrentUser() user: AuthUser, @Body() dto: CreatePurchasesDto) {
    return this.sales.createPurchases(user, dto);
  }

  @Delete('purchases/:id')
  deletePurchase(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.sales.deletePurchase(user, id);
  }

  @Get('wastage')
  wastage(@CurrentUser() user: AuthUser, @Query() q: RangeQuery) {
    return this.sales.listWastage(user, q);
  }

  @Post('wastage')
  createWastage(@CurrentUser() user: AuthUser, @Body() dto: CreateWastageDto) {
    return this.sales.createWastage(user, dto);
  }

  @Delete('wastage/:id')
  deleteWastage(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.sales.deleteWastage(user, id);
  }

  @Get('expenses')
  expenses(@CurrentUser() user: AuthUser, @Query() q: RangeQuery) {
    return this.sales.listExpenses(user, q);
  }

  @Post('expenses')
  createExpense(@CurrentUser() user: AuthUser, @Body() dto: CreateExpenseDto) {
    return this.sales.createExpense(user, dto);
  }

  @Delete('expenses/:id')
  deleteExpense(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.sales.deleteExpense(user, id);
  }
}

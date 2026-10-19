import { Controller, Get, Query } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';

@Auth('ADMIN', 'STAFF')
@Controller('reports')
export class ReportsController {
  constructor(private reports: ReportsService) {}

  // Also open to BILLING (POS cashiers) for the end-of-day cash-drawer
  // summary — by-staff below stays ADMIN/STAFF only.
  @Auth('ADMIN', 'STAFF', 'BILLING')
  @Get('summary')
  summary(
    @CurrentUser() user: AuthUser,
    @Query('storeId') storeId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.summary(user, storeId, from, to);
  }

  @Get('by-staff')
  byStaff(
    @CurrentUser() user: AuthUser,
    @Query('storeId') storeId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.byStaff(user, storeId, from, to);
  }
}

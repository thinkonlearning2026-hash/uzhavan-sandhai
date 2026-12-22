import { Controller, Get, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ReportsService } from './reports.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { buildInvoicePdf } from './invoice-pdf';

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

  // Weight (base-unit quantity) sold per product — used for the daily
  // "how many kg of each vegetable" view in the admin app.
  @Get('product-sales')
  productSales(
    @CurrentUser() user: AuthUser,
    @Query('storeId') storeId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.reports.productSales(user, storeId, from, to);
  }

  // Downloadable daily (or any date-range) sales summary as a PDF, laid
  // out like a tax invoice — for filing or handing to an accountant.
  @Get('invoice-pdf')
  async invoicePdf(
    @CurrentUser() user: AuthUser,
    @Res() res: Response,
    @Query('storeId') storeId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const data = await this.reports.invoiceData(user, storeId, from, to);
    const filename = `sales-summary-${data.range.from.toISOString().slice(0, 10)}_to_${data.range.to
      .toISOString()
      .slice(0, 10)}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    const doc = buildInvoicePdf(data);
    doc.pipe(res);
    doc.end();
  }
}

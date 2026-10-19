import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/roles';

@Injectable()
export class ReportsService {
  constructor(private prisma: PrismaService) {}

  // A sales summary over a date range. "Sales" here means every order that
  // wasn't cancelled — including COD orders still awaiting delivery, since
  // the sale is committed (stock is already deducted) even before cash
  // actually changes hands. GST is the amount extracted from each line's
  // tax-inclusive price, not an additional charge.
  async summary(user: AuthUser, storeId: string | undefined, fromStr?: string, toStr?: string) {
    const id = this.resolveStore(user, storeId);
    const to = toStr ? new Date(toStr) : new Date();
    const from = fromStr ? new Date(fromStr) : new Date(to.getTime() - 30 * 24 * 60 * 60 * 1000);

    const orders = await this.prisma.order.findMany({
      where: {
        storeId: id,
        placedAt: { gte: from, lte: to },
        status: { not: 'CANCELLED' },
      },
      include: { items: true },
    });

    const totalSales = orders.reduce((sum, o) => sum + o.total, 0);
    const totalOrders = orders.length;
    const avgOrderValue = totalOrders ? Math.round(totalSales / totalOrders) : 0;

    const byPaymentMethod = this.groupSum(orders, (o) => o.paymentMethod);
    const bySource = this.groupSum(orders, (o) => o.source);

    const productTotals = new Map<string, { qty: number; amount: number }>();
    let gstCollected = 0;
    for (const order of orders) {
      for (const item of order.items) {
        const qty = item.qty.toNumber();
        const gstPercent = item.gstPercent.toNumber();
        gstCollected += item.lineTotal - item.lineTotal / (1 + gstPercent / 100);

        const existing = productTotals.get(item.nameSnapshot) ?? { qty: 0, amount: 0 };
        existing.qty += qty;
        existing.amount += item.lineTotal;
        productTotals.set(item.nameSnapshot, existing);
      }
    }
    const topProducts = [...productTotals.entries()]
      .map(([name, v]) => ({ name, qty: v.qty, amount: v.amount }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 10);

    const byDay = new Map<string, { amount: number; orders: number }>();
    for (const order of orders) {
      const day = order.placedAt.toISOString().slice(0, 10);
      const existing = byDay.get(day) ?? { amount: 0, orders: 0 };
      existing.amount += order.total;
      existing.orders += 1;
      byDay.set(day, existing);
    }
    const salesByDay = [...byDay.entries()]
      .map(([date, v]) => ({ date, ...v }))
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      range: { from: from.toISOString(), to: to.toISOString() },
      totalSales,
      totalOrders,
      avgOrderValue,
      gstCollected: Math.round(gstCollected),
      byPaymentMethod,
      bySource,
      topProducts,
      salesByDay,
    };
  }

  // Everything the downloadable daily-invoice PDF needs: the same sales
  // totals as summary() above, plus a GST breakup by rate (for filing)
  // and the store's own letterhead details — kept separate from
  // summary() since nothing else needs the GST-by-rate breakdown or the
  // store row.
  async invoiceData(user: AuthUser, storeId: string | undefined, fromStr?: string, toStr?: string) {
    const id = this.resolveStore(user, storeId);
    const to = toStr ? new Date(toStr) : new Date();
    const from = fromStr ? new Date(fromStr) : new Date(to.getTime() - 24 * 60 * 60 * 1000);

    const [store, orders] = await Promise.all([
      this.prisma.store.findUniqueOrThrow({ where: { id } }),
      this.prisma.order.findMany({
        where: { storeId: id, placedAt: { gte: from, lte: to }, status: { not: 'CANCELLED' } },
        include: { items: true },
        orderBy: { placedAt: 'asc' },
      }),
    ]);

    const totalSales = orders.reduce((sum, o) => sum + o.total, 0);
    const totalDiscount = orders.reduce((sum, o) => sum + o.discount, 0);
    const totalDeliveryFee = orders.reduce((sum, o) => sum + o.deliveryFee, 0);
    const byPaymentMethod = this.groupSum(orders, (o) => o.paymentMethod);

    const byGstRate = new Map<string, { taxable: number; tax: number }>();
    for (const order of orders) {
      for (const item of order.items) {
        const rate = item.gstPercent.toNumber();
        const taxable = item.lineTotal / (1 + rate / 100);
        const tax = item.lineTotal - taxable;
        const key = rate.toString();
        const existing = byGstRate.get(key) ?? { taxable: 0, tax: 0 };
        existing.taxable += taxable;
        existing.tax += tax;
        byGstRate.set(key, existing);
      }
    }
    const gstBreakup = [...byGstRate.entries()]
      .map(([rate, v]) => ({ rate: Number(rate), taxable: Math.round(v.taxable), tax: Math.round(v.tax) }))
      .sort((a, b) => a.rate - b.rate);
    const totalGst = gstBreakup.reduce((sum, g) => sum + g.tax, 0);

    return {
      store,
      range: { from, to },
      totalOrders: orders.length,
      totalSales,
      totalDiscount,
      totalDeliveryFee,
      totalGst,
      byPaymentMethod,
      gstBreakup,
    };
  }

  // Per-staff sales activity over a date range — "counter activity": how
  // many orders each staff member rang up and for how much. Only POS orders
  // carry a cashierId (online orders have no cashier), so this is scoped to
  // in-store billing, which is what "counter" means here.
  async byStaff(user: AuthUser, storeId: string | undefined, fromStr?: string, toStr?: string) {
    const id = this.resolveStore(user, storeId);
    const to = toStr ? new Date(toStr) : new Date();
    const from = fromStr ? new Date(fromStr) : new Date(to.getTime() - 24 * 60 * 60 * 1000);

    const orders = await this.prisma.order.findMany({
      where: {
        storeId: id,
        placedAt: { gte: from, lte: to },
        status: { not: 'CANCELLED' },
        cashierId: { not: null },
      },
      select: { cashierId: true, total: true },
    });

    const byCashier = new Map<string, { orders: number; amount: number }>();
    for (const order of orders) {
      const key = order.cashierId as string;
      const existing = byCashier.get(key) ?? { orders: 0, amount: 0 };
      existing.orders += 1;
      existing.amount += order.total;
      byCashier.set(key, existing);
    }

    const staffIds = [...byCashier.keys()];
    const staff = staffIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: staffIds } },
          select: { id: true, name: true, phone: true },
        })
      : [];
    const staffById = new Map(staff.map((s) => [s.id, s]));

    return {
      range: { from: from.toISOString(), to: to.toISOString() },
      staff: staffIds
        .map((staffId) => ({
          staffId,
          name: staffById.get(staffId)?.name ?? null,
          phone: staffById.get(staffId)?.phone ?? '',
          orders: byCashier.get(staffId)!.orders,
          amount: byCashier.get(staffId)!.amount,
        }))
        .sort((a, b) => b.amount - a.amount),
    };
  }

  private groupSum<T extends { total: number }>(rows: T[], keyOf: (row: T) => string) {
    const map = new Map<string, { count: number; amount: number }>();
    for (const row of rows) {
      const key = keyOf(row);
      const existing = map.get(key) ?? { count: 0, amount: 0 };
      existing.count += 1;
      existing.amount += row.total;
      map.set(key, existing);
    }
    return [...map.entries()].map(([key, v]) => ({ key, ...v }));
  }

  private resolveStore(user: AuthUser, requested?: string): string {
    if (user.role === 'ADMIN') {
      if (!requested) throw new BadRequestException('storeId is required');
      return requested;
    }
    if (!user.storeId) throw new BadRequestException('User is not assigned to a store');
    if (requested && requested !== user.storeId) {
      throw new ForbiddenException('Not your store');
    }
    return user.storeId;
  }
}

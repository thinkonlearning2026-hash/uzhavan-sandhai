import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StockReason } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/roles';
import { istDay, istRange } from '../common/ist';
import { netLineAmounts } from '../common/net-lines';
import { CreateExpenseDto, CreatePurchasesDto, CreateWastageDto, RangeQuery } from './dto';

const PRODUCT_SELECT = {
  select: { name: true, variants: { select: { unit: true }, take: 1 } },
} as const;

// Cost of one base unit (paise, unrounded) of a product on a given day.
type CostLookup = (productId: string, day: string) => number | null;

// `@db.Date` columns come back as UTC midnight of the calendar day.
const dayOf = (date: Date) => date.toISOString().slice(0, 10);
const round3 = (n: number) => Math.round(n * 1000) / 1000;

@Injectable()
export class SalesService {
  constructor(private prisma: PrismaService) {}

  // --- Profit and item-wise sales ---

  async overview(user: AuthUser, q: RangeQuery) {
    const storeId = this.resolveStore(user, q.storeId);
    this.checkRange(q);
    const range = istRange(q.from, q.to);
    const days = { gte: new Date(q.from), lte: new Date(q.to) };

    const [orders, returns, purchases, wastages, expenses, costOf] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          storeId,
          placedAt: range,
          status: { not: 'CANCELLED' },
          // An online payment that was never completed isn't a sale.
          NOT: { paymentMethod: 'RAZORPAY', paymentStatus: 'PENDING' },
        },
        include: { items: { include: { product: PRODUCT_SELECT } } },
      }),
      this.prisma.return.findMany({
        where: { storeId, createdAt: range },
        include: {
          order: { select: { placedAt: true } },
          items: { include: { orderItem: { include: { product: PRODUCT_SELECT } } } },
        },
      }),
      this.prisma.purchase.findMany({ where: { storeId, date: days }, select: { date: true, total: true } }),
      this.prisma.wastage.findMany({ where: { storeId, date: days } }),
      this.prisma.expense.findMany({ where: { storeId, date: days } }),
      this.costLookup(storeId),
    ]);

    interface Row {
      productId: string;
      name: string;
      unit: string;
      qty: number;
      sales: number;
      cost: number;
      costMissing: boolean;
    }
    const rows = new Map<string, Row>();
    const daily = new Map<string, { sales: number; cost: number; wastage: number; expenses: number }>();
    const dayRow = (day: string) => {
      let row = daily.get(day);
      if (!row) daily.set(day, (row = { sales: 0, cost: 0, wastage: 0, expenses: 0 }));
      return row;
    };
    const addLine = (
      productId: string,
      product: { name: string; variants: { unit: string }[] },
      baseQty: number,
      amount: number,
      soldOn: string,
      countedOn: string,
    ) => {
      let row = rows.get(productId);
      if (!row) {
        row = {
          productId,
          name: product.name,
          unit: product.variants[0]?.unit ?? 'KG',
          qty: 0,
          sales: 0,
          cost: 0,
          costMissing: false,
        };
        rows.set(productId, row);
      }
      const unitCost = costOf(productId, soldOn);
      const cost = (unitCost ?? 0) * baseQty;
      row.qty += baseQty;
      row.sales += amount;
      row.cost += cost;
      if (unitCost === null) row.costMissing = true;
      const d = dayRow(countedOn);
      d.sales += amount;
      d.cost += cost;
    };

    let deliveryFees = 0;
    let negotiated = 0;
    let negotiatedBills = 0;
    const byPayment = new Map<string, { count: number; amount: number }>();
    for (const order of orders) {
      const day = istDay(order.placedAt);
      const net = netLineAmounts(order);
      for (const item of order.items) {
        addLine(item.productId, item.product, item.baseQty.toNumber(), net.get(item.id) ?? 0, day, day);
      }
      deliveryFees += order.deliveryFee;
      dayRow(day).sales += order.deliveryFee;
      negotiated += order.negotiatedDiscount;
      if (order.negotiatedDiscount > 0) negotiatedBills += 1;
      const p = byPayment.get(order.paymentMethod) ?? { count: 0, amount: 0 };
      p.count += 1;
      p.amount += order.total;
      byPayment.set(order.paymentMethod, p);
    }

    // A return takes back both the money and the goods, on the day it
    // happened, at the cost those goods had when they were sold.
    let refunds = 0;
    for (const ret of returns) {
      refunds += ret.refundAmount;
      for (const line of ret.items) {
        const sold = line.orderItem;
        const baseQty = (line.qty.toNumber() * sold.baseQty.toNumber()) / sold.qty.toNumber();
        addLine(
          sold.productId,
          sold.product,
          -baseQty,
          -line.lineAmount,
          istDay(ret.order.placedAt),
          istDay(ret.createdAt),
        );
      }
    }

    let wastageCost = 0;
    let wastageMissingCost = 0;
    for (const w of wastages) {
      const unitCost = costOf(w.productId, dayOf(w.date));
      if (unitCost === null) wastageMissingCost += 1;
      const cost = (unitCost ?? 0) * w.qty.toNumber();
      wastageCost += cost;
      dayRow(dayOf(w.date)).wastage += cost;
    }
    let expenseTotal = 0;
    for (const e of expenses) {
      expenseTotal += e.amount;
      dayRow(dayOf(e.date)).expenses += e.amount;
    }

    const items = [...rows.values()]
      .map((r) => {
        const qty = round3(r.qty);
        const cost = Math.round(r.cost);
        const known = !r.costMissing;
        return {
          productId: r.productId,
          name: r.name,
          unit: r.unit,
          qty,
          sales: r.sales,
          sellRate: qty > 0 ? Math.round(r.sales / qty) : null,
          costRate: known && qty > 0 ? Math.round(r.cost / qty) : null,
          cost: known ? cost : null,
          grossProfit: known ? r.sales - cost : null,
        };
      })
      .sort((a, b) => b.sales - a.sales);

    const revenue = [...rows.values()].reduce((sum, r) => sum + r.sales, 0) + deliveryFees;
    const costOfGoods = Math.round([...rows.values()].reduce((sum, r) => sum + r.cost, 0));
    const wastage = Math.round(wastageCost);
    const grossProfit = revenue - costOfGoods;

    return {
      range: { from: q.from, to: q.to },
      bills: orders.length,
      revenue,
      deliveryFees,
      refunds,
      costOfGoods,
      grossProfit,
      wastageCost: wastage,
      expenses: expenseTotal,
      netProfit: grossProfit - wastage - expenseTotal,
      purchaseSpend: purchases.reduce((sum, p) => sum + p.total, 0),
      purchaseCount: purchases.length,
      negotiated,
      negotiatedBills,
      wastageMissingCost,
      byPayment: [...byPayment.entries()].map(([method, v]) => ({ method, ...v })),
      byDay: [...daily.entries()]
        .map(([date, d]) => ({
          date,
          sales: d.sales,
          profit: Math.round(d.sales - d.cost - d.wastage - d.expenses),
        }))
        .sort((a, b) => a.date.localeCompare(b.date)),
      items,
    };
  }

  // --- Stock summary ---

  async stock(user: AuthUser, q: RangeQuery) {
    const storeId = this.resolveStore(user, q.storeId);
    this.checkRange(q);
    const range = istRange(q.from, q.to);
    const days = { gte: new Date(q.from), lte: new Date(q.to) };

    const [products, bought, wasted, sold, returned, costOf] = await Promise.all([
      this.prisma.product.findMany({
        where: { isActive: true },
        select: {
          id: true,
          name: true,
          variants: { select: { unit: true }, take: 1 },
          inventory: { where: { storeId } },
        },
        orderBy: { name: 'asc' },
      }),
      this.prisma.purchase.groupBy({ by: ['productId'], where: { storeId, date: days }, _sum: { qty: true } }),
      this.prisma.wastage.groupBy({ by: ['productId'], where: { storeId, date: days }, _sum: { qty: true } }),
      this.prisma.orderItem.groupBy({
        by: ['productId'],
        where: {
          order: {
            storeId,
            placedAt: range,
            status: { not: 'CANCELLED' },
            NOT: { paymentMethod: 'RAZORPAY', paymentStatus: 'PENDING' },
          },
        },
        _sum: { baseQty: true },
      }),
      this.prisma.returnItem.findMany({
        where: { return: { storeId, createdAt: range } },
        select: { qty: true, orderItem: { select: { productId: true, qty: true, baseQty: true } } },
      }),
      this.costLookup(storeId),
    ]);

    const boughtBy = new Map(bought.map((r) => [r.productId, r._sum.qty?.toNumber() ?? 0]));
    const wastedBy = new Map(wasted.map((r) => [r.productId, r._sum.qty?.toNumber() ?? 0]));
    const soldBy = new Map(sold.map((r) => [r.productId, r._sum.baseQty?.toNumber() ?? 0]));
    for (const { qty, orderItem: o } of returned) {
      const baseQty = (qty.toNumber() * o.baseQty.toNumber()) / o.qty.toNumber();
      soldBy.set(o.productId, (soldBy.get(o.productId) ?? 0) - baseQty);
    }

    const today = istDay(new Date());
    return products.map((p) => {
      const inv = p.inventory[0];
      const stock = inv?.stock.toNumber() ?? 0;
      const reorderLevel = inv?.lowStockAt.toNumber() ?? 0;
      const unitCost = costOf(p.id, today);
      return {
        productId: p.id,
        name: p.name,
        unit: p.variants[0]?.unit ?? 'KG',
        purchased: round3(boughtBy.get(p.id) ?? 0),
        sold: round3(soldBy.get(p.id) ?? 0),
        wasted: round3(wastedBy.get(p.id) ?? 0),
        stock,
        costRate: unitCost === null ? null : Math.round(unitCost),
        value: unitCost === null ? null : Math.round(unitCost * stock),
        reorderLevel,
        reorder: stock <= reorderLevel,
      };
    });
  }

  // --- Purchases ---

  async listPurchases(user: AuthUser, q: RangeQuery) {
    const storeId = this.resolveStore(user, q.storeId);
    this.checkRange(q);
    const [rows, suppliers] = await Promise.all([
      this.prisma.purchase.findMany({
        where: { storeId, date: { gte: new Date(q.from), lte: new Date(q.to) } },
        include: { product: PRODUCT_SELECT },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.purchase.findMany({
        where: { storeId, supplier: { not: null } },
        distinct: ['supplier'],
        select: { supplier: true },
        orderBy: { supplier: 'asc' },
      }),
    ]);
    return {
      suppliers: suppliers.map((s) => s.supplier as string),
      rows: rows.map((r) => ({
        id: r.id,
        date: dayOf(r.date),
        name: r.product.name,
        unit: r.product.variants[0]?.unit ?? 'KG',
        qty: r.qty.toNumber(),
        unitCost: Math.round(r.total / r.qty.toNumber()),
        total: r.total,
        supplier: r.supplier,
        billRef: r.billRef,
      })),
    };
  }

  async createPurchases(user: AuthUser, dto: CreatePurchasesDto) {
    const storeId = this.resolveStore(user, dto.storeId);
    const date = this.entryDate(dto.date);

    return this.prisma.$transaction(
      async (tx) => {
        for (const line of dto.lines) {
          await this.requireProduct(tx, line.productId);
          const purchase = await tx.purchase.create({
            data: {
              storeId,
              productId: line.productId,
              date,
              qty: line.qty,
              total: line.total,
              supplier: dto.supplier?.trim() || null,
              billRef: dto.billRef?.trim() || null,
              createdBy: user.id,
            },
          });
          await this.moveStock(tx, user, storeId, line.productId, line.qty, 'PURCHASE', {
            refType: 'Purchase',
            refId: purchase.id,
          });

          if (line.sellPrice !== undefined) {
            const variants = await tx.productVariant.findMany({
              where: { productId: line.productId, isActive: true },
            });
            for (const v of variants) {
              const price = Math.round(line.sellPrice * v.unitQty.toNumber());
              await tx.productVariant.update({
                where: { id: v.id },
                data: { price, mrp: Math.max(v.mrp, price) },
              });
            }
          }
        }
        return { saved: dto.lines.length };
      },
      { timeout: 30_000 },
    );
  }

  async deletePurchase(user: AuthUser, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.purchase.findUnique({ where: { id } });
      if (!row) throw new NotFoundException('Purchase not found');
      this.resolveStore(user, row.storeId);
      await this.moveStock(tx, user, row.storeId, row.productId, -row.qty.toNumber(), 'ADJUSTMENT', {
        refType: 'Purchase',
        refId: row.id,
        note: 'Purchase entry deleted',
      });
      await tx.purchase.delete({ where: { id } });
      return { deleted: true };
    });
  }

  // --- Wastage ---

  async listWastage(user: AuthUser, q: RangeQuery) {
    const storeId = this.resolveStore(user, q.storeId);
    this.checkRange(q);
    const [rows, costOf] = await Promise.all([
      this.prisma.wastage.findMany({
        where: { storeId, date: { gte: new Date(q.from), lte: new Date(q.to) } },
        include: { product: PRODUCT_SELECT },
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      }),
      this.costLookup(storeId),
    ]);
    return rows.map((r) => {
      const unitCost = costOf(r.productId, dayOf(r.date));
      return {
        id: r.id,
        date: dayOf(r.date),
        name: r.product.name,
        unit: r.product.variants[0]?.unit ?? 'KG',
        qty: r.qty.toNumber(),
        unitCost: unitCost === null ? null : Math.round(unitCost),
        cost: unitCost === null ? null : Math.round(unitCost * r.qty.toNumber()),
        reason: r.reason,
        notes: r.notes,
      };
    });
  }

  async createWastage(user: AuthUser, dto: CreateWastageDto) {
    const storeId = this.resolveStore(user, dto.storeId);
    const date = this.entryDate(dto.date);
    return this.prisma.$transaction(async (tx) => {
      await this.requireProduct(tx, dto.productId);
      const row = await tx.wastage.create({
        data: {
          storeId,
          productId: dto.productId,
          date,
          qty: dto.qty,
          reason: dto.reason.trim(),
          notes: dto.notes?.trim() || null,
          createdBy: user.id,
        },
      });
      await this.moveStock(tx, user, storeId, dto.productId, -dto.qty, 'WASTAGE', {
        refType: 'Wastage',
        refId: row.id,
        note: row.reason,
      });
      return { id: row.id };
    });
  }

  async deleteWastage(user: AuthUser, id: string) {
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.wastage.findUnique({ where: { id } });
      if (!row) throw new NotFoundException('Wastage entry not found');
      this.resolveStore(user, row.storeId);
      // Delete first: if two people delete it at once, only one gets past
      // this line, so the stock is never put back twice.
      await tx.wastage.delete({ where: { id } });
      await this.moveStock(tx, user, row.storeId, row.productId, row.qty.toNumber(), 'ADJUSTMENT', {
        refType: 'Wastage',
        refId: row.id,
        note: 'Wastage entry deleted',
      });
      return { deleted: true };
    });
  }

  // --- Expenses ---

  async listExpenses(user: AuthUser, q: RangeQuery) {
    const storeId = this.resolveStore(user, q.storeId);
    this.checkRange(q);
    const rows = await this.prisma.expense.findMany({
      where: { storeId, date: { gte: new Date(q.from), lte: new Date(q.to) } },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((r) => ({ ...r, date: dayOf(r.date) }));
  }

  async createExpense(user: AuthUser, dto: CreateExpenseDto) {
    const storeId = this.resolveStore(user, dto.storeId);
    return this.prisma.expense.create({
      data: {
        storeId,
        date: this.entryDate(dto.date),
        category: dto.category.trim(),
        description: dto.description?.trim() || null,
        amount: dto.amount,
        paidTo: dto.paidTo?.trim() || null,
        paymentMode: dto.paymentMode,
        createdBy: user.id,
      },
    });
  }

  async deleteExpense(user: AuthUser, id: string) {
    const row = await this.prisma.expense.findUnique({ where: { id } });
    if (!row) throw new NotFoundException('Expense not found');
    this.resolveStore(user, row.storeId);
    await this.prisma.expense.delete({ where: { id } });
    return { deleted: true };
  }

  // --- internals ---

  // A product's cost on a day is what was paid in its latest purchase up to
  // then (averaged, if it was bought more than once that day). Sales made
  // before the first purchase entry fall back to that first one. Working it
  // out from the purchase entries — rather than storing it on each bill —
  // means entering this morning's purchase in the evening, or correcting a
  // wrong one, puts the profit right by itself.
  private async costLookup(storeId: string): Promise<CostLookup> {
    const rows = await this.prisma.purchase.groupBy({
      by: ['productId', 'date'],
      where: { storeId },
      _sum: { qty: true, total: true },
      orderBy: { date: 'asc' },
    });
    const history = new Map<string, { day: string; cost: number }[]>();
    for (const r of rows) {
      const list = history.get(r.productId) ?? [];
      list.push({ day: dayOf(r.date), cost: (r._sum.total ?? 0) / r._sum.qty!.toNumber() });
      history.set(r.productId, list);
    }
    return (productId, day) => {
      const list = history.get(productId);
      if (!list) return null;
      for (let i = list.length - 1; i >= 0; i--) {
        if (list[i].day <= day) return list[i].cost;
      }
      return list[0].cost;
    };
  }

  private async moveStock(
    tx: Prisma.TransactionClient,
    user: AuthUser,
    storeId: string,
    productId: string,
    delta: number,
    reason: StockReason,
    ref: { refType: string; refId: string; note?: string },
  ) {
    const inv = await tx.storeInventory.upsert({
      where: { storeId_productId: { storeId, productId } },
      update: {},
      create: { storeId, productId },
    });
    // The check and the change are one statement, so a bill being saved at
    // the same moment can't push stock below zero.
    const changed = await tx.storeInventory.updateMany({
      where: { id: inv.id, ...(delta < 0 && { stock: { gte: -delta } }) },
      data: { stock: { increment: delta } },
    });
    if (changed.count === 0) {
      throw new BadRequestException(
        `Only ${inv.stock.toNumber()} in stock — cannot take off ${-delta}. Correct the stock in Inventory first.`,
      );
    }
    await tx.stockMovement.create({
      data: { inventoryId: inv.id, delta, reason, createdBy: user.id, ...ref },
    });
  }

  private async requireProduct(tx: Prisma.TransactionClient, id: string) {
    const product = await tx.product.findUnique({ where: { id }, select: { id: true } });
    if (!product) throw new BadRequestException('Choose a product from the list');
  }

  private entryDate(day: string): Date {
    const date = new Date(day);
    if (Number.isNaN(date.getTime()) || dayOf(date) !== day) {
      throw new BadRequestException('That date does not exist');
    }
    if (day > istDay(new Date())) throw new BadRequestException('The date cannot be in the future');
    return date;
  }

  private checkRange(q: RangeQuery) {
    for (const day of [q.from, q.to]) {
      if (Number.isNaN(new Date(day).getTime())) throw new BadRequestException('That date does not exist');
    }
    if (q.from > q.to) throw new BadRequestException('"From" must be on or before "to"');
  }

  private resolveStore(user: AuthUser, requested?: string): string {
    if (user.role === 'ADMIN') {
      if (!requested) throw new BadRequestException('storeId is required');
      return requested;
    }
    if (!user.storeId) throw new BadRequestException('User is not assigned to a store');
    if (requested && requested !== user.storeId) throw new ForbiddenException('Not your store');
    return user.storeId;
  }
}

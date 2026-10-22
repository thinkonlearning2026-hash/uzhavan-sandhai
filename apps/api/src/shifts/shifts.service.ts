import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/roles';
import { StartShiftDto, CloseShiftDto } from './dto';

// v1 is single-counter-per-store: only one open shift per store at a time,
// regardless of which cashier opened it. Cash reconciliation is computed
// from that store's CASH activity during the shift window, not tied to an
// individual till/register.
@Injectable()
export class ShiftsService {
  constructor(private prisma: PrismaService) {}

  async start(user: AuthUser, dto: StartShiftDto) {
    const storeId = this.resolveStore(user, dto.storeId);

    const open = await this.prisma.shift.findFirst({
      where: { storeId, closedAt: null },
      include: { openedByUser: { select: { name: true, phone: true } } },
    });
    if (open) {
      const who = open.openedByUser.name || open.openedByUser.phone;
      throw new BadRequestException(
        `A shift is already open (started by ${who}). Close it before starting a new one.`,
      );
    }

    return this.prisma.shift.create({
      data: { storeId, openedBy: user.id, openingCash: dto.openingCash },
      include: { openedByUser: { select: { name: true, phone: true } } },
    });
  }

  async current(user: AuthUser, storeId?: string) {
    const id = this.resolveStore(user, storeId);
    const shift = await this.prisma.shift.findFirst({
      where: { storeId: id, closedAt: null },
      include: { openedByUser: { select: { name: true, phone: true } } },
    });
    if (!shift) return null;
    const paymentBreakdown = await this.paymentBreakdown(id, shift.createdAt, new Date());
    return { ...shift, paymentBreakdown };
  }

  // Sales by payment method for a window, for the "how much have we taken
  // so far" view (open shift) and the final reconciliation summary
  // (closed shift) — separate from expectedCash below, which stays CASH-
  // only and factors in refunds, since that's the number the counted
  // drawer cash actually has to match.
  private async paymentBreakdown(storeId: string, from: Date, to: Date) {
    const rows = await this.prisma.payment.groupBy({
      by: ['method'],
      where: { status: 'PAID', order: { storeId, placedAt: { gte: from, lte: to } } },
      _sum: { amount: true },
      _count: true,
    });
    return rows.map((r) => ({
      method: r.method,
      amount: r._sum.amount ?? 0,
      count: r._count,
    }));
  }

  async close(user: AuthUser, shiftId: string, dto: CloseShiftDto) {
    const shift = await this.prisma.shift.findUnique({ where: { id: shiftId } });
    if (!shift) throw new NotFoundException('Shift not found');
    if (user.role !== 'ADMIN' && shift.storeId !== user.storeId) {
      throw new ForbiddenException('Not your store');
    }
    if (shift.closedAt) {
      throw new BadRequestException('This shift is already closed');
    }

    const closedAt = new Date();

    const cashSales = await this.prisma.payment.aggregate({
      where: {
        method: 'CASH',
        status: 'PAID',
        order: { storeId: shift.storeId, placedAt: { gte: shift.createdAt, lte: closedAt } },
      },
      _sum: { amount: true },
    });
    const cashRefunds = await this.prisma.return.aggregate({
      where: {
        refundMode: 'CASH',
        storeId: shift.storeId,
        createdAt: { gte: shift.createdAt, lte: closedAt },
      },
      _sum: { refundAmount: true },
    });

    const expectedCash =
      shift.openingCash + (cashSales._sum.amount ?? 0) - (cashRefunds._sum.refundAmount ?? 0);

    const paymentBreakdown = await this.paymentBreakdown(shift.storeId, shift.createdAt, closedAt);

    const updated = await this.prisma.shift.update({
      where: { id: shiftId },
      data: {
        closedAt,
        closingCash: dto.countedCash,
        expectedCash,
        notes: dto.notes,
      },
      include: { openedByUser: { select: { name: true, phone: true } } },
    });
    return { ...updated, paymentBreakdown };
  }

  async list(user: AuthUser, storeId?: string) {
    const id = this.resolveStore(user, storeId);
    return this.prisma.shift.findMany({
      where: { storeId: id, closedAt: { not: null } },
      orderBy: { closedAt: 'desc' },
      include: { openedByUser: { select: { name: true, phone: true } } },
      take: 50,
    });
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

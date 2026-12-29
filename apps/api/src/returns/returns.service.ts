import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/roles';
import { netLineAmounts } from '../common/net-lines';
import { CreateReturnDto } from './dto';

@Injectable()
export class ReturnsService {
  constructor(private prisma: PrismaService) {}

  async create(user: AuthUser, dto: CreateReturnDto) {
    let attempt = 0;
    for (;;) {
      try {
        return await this.prisma.$transaction(async (tx) => {
          const order = await tx.order.findUnique({
            where: { id: dto.orderId },
            include: { items: true, store: true },
          });
          if (!order) throw new NotFoundException('Order not found');

          const storeId = this.resolveStore(user, dto.storeId ?? order.storeId);
          if (order.storeId !== storeId) {
            throw new ForbiddenException('That order belongs to a different store');
          }

          const existingReturnItems = await tx.returnItem.findMany({
            where: { orderItem: { orderId: order.id } },
          });
          const alreadyReturned = new Map<string, number>();
          for (const ri of existingReturnItems) {
            alreadyReturned.set(
              ri.orderItemId,
              (alreadyReturned.get(ri.orderItemId) ?? 0) + ri.qty.toNumber(),
            );
          }

          // Refund what was actually paid for each line, i.e. after any
          // coupon or negotiated discount — not its shelf price.
          const netAmounts = netLineAmounts(order);
          let refundAmount = 0;
          const itemsToCreate: Prisma.ReturnItemCreateWithoutReturnInput[] = [];

          for (const line of dto.items) {
            const orderItem = order.items.find((i) => i.id === line.orderItemId);
            if (!orderItem) {
              throw new BadRequestException(`Order item not found: ${line.orderItemId}`);
            }
            const soldQty = orderItem.qty.toNumber();
            const returnedSoFar = alreadyReturned.get(orderItem.id) ?? 0;
            if (line.qty > soldQty - returnedSoFar + 1e-9) {
              throw new BadRequestException(
                `Cannot return more of "${orderItem.nameSnapshot}" than was sold and not already returned`,
              );
            }

            // Worked out cumulatively, so returning a line in several goes
            // adds up to exactly what was paid for it.
            const paid = netAmounts.get(orderItem.id) ?? 0;
            const lineAmount =
              Math.round((paid * Math.min(returnedSoFar + line.qty, soldQty)) / soldQty) -
              Math.round((paid * returnedSoFar) / soldQty);
            refundAmount += lineAmount;
            alreadyReturned.set(orderItem.id, returnedSoFar + line.qty);

            itemsToCreate.push({
              orderItem: { connect: { id: orderItem.id } },
              qty: line.qty,
              lineAmount,
            });

            // How much of the product's shared stock this returned qty is
            // worth, in the same base unit baseQty was snapshotted in —
            // e.g. returning 1 of 2 sold "500g" packs restocks 0.5kg, not
            // "1" of some 500g-only pool that no longer exists as such.
            const baseQtyPerUnit = orderItem.baseQty.toNumber() / orderItem.qty.toNumber();
            const restockBaseQty = line.qty * baseQtyPerUnit;

            // Restock atomically, then log the movement.
            await tx.$executeRaw`
              UPDATE "StoreInventory" SET stock = stock + ${restockBaseQty}
              WHERE "storeId" = ${order.storeId} AND "productId" = ${orderItem.productId}
            `;
            const inv = await tx.storeInventory.findUnique({
              where: { storeId_productId: { storeId: order.storeId, productId: orderItem.productId } },
            });
            if (inv) {
              await tx.stockMovement.create({
                data: {
                  inventoryId: inv.id,
                  delta: restockBaseQty,
                  reason: 'RETURN',
                  refType: 'Order',
                  refId: order.id,
                  note: dto.reason,
                  createdBy: user.id,
                },
              });
            }
          }

          const prefix = `${order.store.code}-CN${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`;
          const seq = await tx.return.count({ where: { number: { startsWith: prefix } } });
          const number = `${prefix}-${String(seq + 1).padStart(4, '0')}`;

          return tx.return.create({
            data: {
              number,
              orderId: order.id,
              storeId: order.storeId,
              reason: dto.reason,
              refundMode: dto.refundMode,
              refundAmount,
              createdBy: user.id,
              items: { create: itemsToCreate },
            },
            include: { items: { include: { orderItem: true } } },
          });
        });
      } catch (err) {
        const isNumberClash = err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
        if (isNumberClash && attempt < 2) {
          attempt += 1;
          continue;
        }
        throw err;
      }
    }
  }

  async list(user: AuthUser, storeId?: string) {
    const id = this.resolveStore(user, storeId);
    return this.prisma.return.findMany({
      where: { storeId: id },
      orderBy: { createdAt: 'desc' },
      include: { order: { select: { number: true, source: true } } },
    });
  }

  async get(user: AuthUser, id: string) {
    const ret = await this.prisma.return.findUnique({
      where: { id },
      include: {
        items: { include: { orderItem: true } },
        order: { include: { store: true } },
      },
    });
    if (!ret) throw new NotFoundException('Return not found');
    if (user.role !== 'ADMIN' && ret.storeId !== user.storeId) {
      throw new ForbiddenException();
    }
    return ret;
  }

  // Finds an order by its human-readable invoice number, for the "look up
  // the original bill" step of a return — scoped to the cashier's own store
  // the same way everything else in POS is.
  async findOrderByNumber(user: AuthUser, number: string, storeId?: string) {
    const id = this.resolveStore(user, storeId);
    const order = await this.prisma.order.findFirst({
      where: { number, storeId: id },
      include: { items: true },
    });
    if (!order) throw new NotFoundException('No bill found with that number');

    const returnItems = await this.prisma.returnItem.findMany({
      where: { orderItem: { orderId: order.id } },
    });
    const returnedByItem = new Map<string, number>();
    for (const ri of returnItems) {
      returnedByItem.set(ri.orderItemId, (returnedByItem.get(ri.orderItemId) ?? 0) + ri.qty.toNumber());
    }

    const netAmounts = netLineAmounts(order);
    return {
      ...order,
      items: order.items.map((item) => ({
        ...item,
        alreadyReturnedQty: returnedByItem.get(item.id) ?? 0,
        netAmount: netAmounts.get(item.id) ?? item.lineTotal,
      })),
    };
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

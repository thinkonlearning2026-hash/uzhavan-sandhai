import { BadRequestException, Body, Controller, Get, Patch, Post, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { AdjustDto, LowStockDto } from './dto';

// Resolves which store an inventory action applies to: staff are locked to
// their own store, admins may act on any store but must say which one.
function resolveStore(user: AuthUser, requested?: string): string {
  if (user.role === 'ADMIN') {
    if (!requested) {
      throw new BadRequestException('storeId is required');
    }
    return requested;
  }

  if (!user.storeId) {
    throw new BadRequestException('User is not assigned to a store');
  }

  if (requested && requested !== user.storeId) {
    throw new BadRequestException('Staff may only manage their own store');
  }

  return user.storeId;
}

@Auth('ADMIN', 'STAFF')
@Controller('inventory')
export class InventoryController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async list(
    @Query('storeId') storeId: string | undefined,
    @Query('lowOnly') lowOnly: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    const resolvedStoreId = resolveStore(user, storeId);

    const rows = await this.prisma.storeInventory.findMany({
      where: { storeId: resolvedStoreId },
      include: { product: { include: { variants: { where: { isActive: true } } } } },
    });

    if (lowOnly === 'true') {
      // Decimal comparison has to happen client-side; Prisma can't compare
      // two columns of the same row in a `where` clause.
      return rows.filter((row) => row.stock.lte(row.lowStockAt));
    }

    return rows;
  }

  @Patch('low-stock')
  setLowStock(@Body() dto: LowStockDto, @CurrentUser() user: AuthUser) {
    const storeId = resolveStore(user, dto.storeId);
    return this.prisma.storeInventory.upsert({
      where: { storeId_productId: { storeId, productId: dto.productId } },
      update: { lowStockAt: dto.lowStockAt },
      create: { storeId, productId: dto.productId, lowStockAt: dto.lowStockAt },
    });
  }

  @Post('adjust')
  async adjust(@Body() dto: AdjustDto, @CurrentUser() user: AuthUser) {
    const storeId = resolveStore(user, dto.storeId);
    if (dto.stock === undefined && dto.delta === undefined) {
      throw new BadRequestException('Provide either stock (absolute) or delta');
    }
    if (dto.stock !== undefined && dto.delta !== undefined) {
      throw new BadRequestException('Provide only one of stock or delta, not both');
    }

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.storeInventory.upsert({
        where: { storeId_productId: { storeId, productId: dto.productId } },
        update: {},
        create: { storeId, productId: dto.productId, stock: 0 },
      });

      // Normalize to a delta either way, so there's one code path for the
      // actual update + movement log below.
      const delta = dto.stock !== undefined ? dto.stock - current.stock.toNumber() : (dto.delta as number);
      if (delta === 0) {
        return current;
      }

      // Guard against going negative: when the delta is a decrease, only
      // apply it if there's enough stock on hand right now.
      const result =
        delta >= 0
          ? await tx.storeInventory.updateMany({
              where: { storeId, productId: dto.productId },
              data: { stock: { increment: delta } },
            })
          : await tx.storeInventory.updateMany({
              where: {
                storeId,
                productId: dto.productId,
                stock: { gte: Math.abs(delta) },
              },
              data: { stock: { increment: delta } },
            });

      if (result.count === 0) {
        throw new BadRequestException('Insufficient stock for this adjustment');
      }

      const inventory = await tx.storeInventory.findUniqueOrThrow({
        where: { storeId_productId: { storeId, productId: dto.productId } },
      });

      await tx.stockMovement.create({
        data: {
          inventoryId: inventory.id,
          delta,
          reason: dto.reason,
          note: dto.note,
          createdBy: user.id,
        },
      });

      return inventory;
    });
  }
}

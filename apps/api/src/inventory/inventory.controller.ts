import { BadRequestException, Body, Controller, Get, Post, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { AdjustDto } from './dto';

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
      include: { variant: { include: { product: true } } },
    });

    if (lowOnly === 'true') {
      // Decimal comparison has to happen client-side; Prisma can't compare
      // two columns of the same row in a `where` clause.
      return rows.filter((row) => row.stock.lte(row.lowStockAt));
    }

    return rows;
  }

  @Post('adjust')
  async adjust(@Body() dto: AdjustDto, @CurrentUser() user: AuthUser) {
    const storeId = resolveStore(user, dto.storeId);

    return this.prisma.$transaction(async (tx) => {
      await tx.storeInventory.upsert({
        where: { storeId_variantId: { storeId, variantId: dto.variantId } },
        update: {},
        create: { storeId, variantId: dto.variantId, stock: 0 },
      });

      // Guard against going negative: when the delta is a decrease, only
      // apply it if there's enough stock on hand right now.
      const result =
        dto.delta >= 0
          ? await tx.storeInventory.updateMany({
              where: { storeId, variantId: dto.variantId },
              data: { stock: { increment: dto.delta } },
            })
          : await tx.storeInventory.updateMany({
              where: {
                storeId,
                variantId: dto.variantId,
                stock: { gte: Math.abs(dto.delta) },
              },
              data: { stock: { increment: dto.delta } },
            });

      if (result.count === 0) {
        throw new BadRequestException('Insufficient stock for this adjustment');
      }

      const inventory = await tx.storeInventory.findUniqueOrThrow({
        where: { storeId_variantId: { storeId, variantId: dto.variantId } },
      });

      await tx.stockMovement.create({
        data: {
          inventoryId: inventory.id,
          delta: dto.delta,
          reason: dto.reason,
          note: dto.note,
          createdBy: user.id,
        },
      });

      return inventory;
    });
  }
}

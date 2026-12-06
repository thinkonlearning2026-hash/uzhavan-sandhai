import { Controller, Delete, Get, NotFoundException, Param, Post } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';

// A customer's hearted products. Every route is scoped to the logged-in
// user — nobody can read or change someone else's list.
@Auth()
@Controller('wishlist')
export class WishlistController {
  constructor(private prisma: PrismaService) {}

  // Full product objects (same shape as the catalog), newest-hearted
  // first, so the client can render the list without a second round trip.
  // Products that have since been deactivated are left out rather than
  // shown as unbuyable.
  @Get()
  async list(@CurrentUser() user: AuthUser) {
    const items = await this.prisma.wishlistItem.findMany({
      where: { userId: user.id, product: { isActive: true } },
      orderBy: { createdAt: 'desc' },
      include: { product: { include: { variants: { where: { isActive: true } } } } },
    });
    return items.map((i) => i.product);
  }

  // Idempotent: hearting something already hearted just succeeds.
  @Post(':productId')
  async add(@CurrentUser() user: AuthUser, @Param('productId') productId: string) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new NotFoundException('Product not found');
    await this.prisma.wishlistItem.upsert({
      where: { userId_productId: { userId: user.id, productId } },
      create: { userId: user.id, productId },
      update: {},
    });
    return { productId, wishlisted: true };
  }

  @Delete(':productId')
  async remove(@CurrentUser() user: AuthUser, @Param('productId') productId: string) {
    await this.prisma.wishlistItem.deleteMany({ where: { userId: user.id, productId } });
    return { productId, wishlisted: false };
  }
}

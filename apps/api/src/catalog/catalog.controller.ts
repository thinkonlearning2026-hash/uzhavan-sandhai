import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Auth } from '../common/roles';
import {
  CategoryDto,
  UpdateCategoryDto,
  ProductDto,
  UpdateProductDto,
  VariantDto,
  UpdateVariantDto,
  BulkPriceUpdateDto,
} from './dto';

// Turns a product/category name into a URL-safe slug.
function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Controller('catalog')
export class CatalogController {
  constructor(private prisma: PrismaService) {}

  // --- Public browsing endpoints ---

  @Get('categories')
  getCategories() {
    return this.prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
  }

  @Get('products')
  async getProducts(
    @Query('categoryId') categoryId?: string,
    @Query('q') q?: string,
    @Query('storeId') storeId?: string,
  ) {
    const products = await this.prisma.product.findMany({
      where: {
        isActive: true,
        ...(categoryId ? { categoryId } : {}),
        ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
      },
      include: {
        variants: { where: { isActive: true } },
        // Stock lives on the product (shared across its pack sizes), not
        // the variant — see StoreInventory.
        ...(storeId ? { inventory: { where: { storeId } } } : {}),
      },
      orderBy: { name: 'asc' },
    });

    return products;
  }

  // Storefront "Fast selling" shelf: the products customers have bought
  // the most (by quantity, excluding cancelled orders) in the last 30
  // days, as full catalog products. On a young store with little sales
  // history it is topped up with other active products so the shelf is
  // never empty — real sellers always come first.
  @Get('fast-selling')
  async getFastSelling(@Query('storeId') storeId?: string, @Query('limit') limitRaw?: string) {
    const limit = Math.min(Math.max(parseInt(limitRaw ?? '', 10) || 6, 1), 24);
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const top = await this.prisma.orderItem.groupBy({
      by: ['productId'],
      where: {
        order: {
          ...(storeId ? { storeId } : {}),
          placedAt: { gte: since },
          status: { not: 'CANCELLED' },
        },
      },
      _sum: { qty: true },
      orderBy: { _sum: { qty: 'desc' } },
      take: limit * 2, // headroom: some may be deactivated since
    });

    const include = {
      variants: { where: { isActive: true } },
      ...(storeId ? { inventory: { where: { storeId } } } : {}),
    };
    const ids = top.map((t) => t.productId);
    const found = await this.prisma.product.findMany({
      where: { id: { in: ids }, isActive: true },
      include,
    });
    const rank = new Map(ids.map((id, i) => [id, i]));
    const result = found
      .filter((p) => p.variants.length > 0)
      .sort((a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0))
      .slice(0, limit);

    if (result.length < limit) {
      const filler = await this.prisma.product.findMany({
        where: { isActive: true, id: { notIn: result.map((p) => p.id) }, variants: { some: { isActive: true } } },
        include,
        orderBy: { name: 'asc' },
        take: limit - result.length,
      });
      result.push(...filler);
    }
    return result;
  }

  // POS quick-access grid: the store's best-selling variants over the
  // last 30 days, as ready-to-bill variant+product pairs — not just
  // names, so the cashier can tap straight to "add" with no search step.
  @Get('favorites')
  async getFavorites(@Query('storeId') storeId?: string) {
    if (!storeId) return [];
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const topVariants = await this.prisma.orderItem.groupBy({
      by: ['variantId'],
      where: { order: { storeId, placedAt: { gte: since } } },
      _sum: { qty: true },
      orderBy: { _sum: { qty: 'desc' } },
      take: 8,
    });
    if (topVariants.length === 0) return [];

    const variantIds = topVariants.map((v) => v.variantId);
    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: variantIds }, isActive: true },
      include: {
        product: { include: { inventory: { where: { storeId } } } },
      },
    });

    const popularityOrder = new Map(variantIds.map((id, i) => [id, i]));
    return variants
      .filter((v) => v.product.inventory[0]?.isListed)
      .sort((a, b) => (popularityOrder.get(a.id) ?? 0) - (popularityOrder.get(b.id) ?? 0));
  }

  @Get('products/:slug')
  async getProduct(@Param('slug') slug: string, @Query('storeId') storeId?: string) {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: {
        variants: { where: { isActive: true } },
        ...(storeId && { inventory: { where: { storeId } } }),
      },
    });

    if (!product || !product.isActive) {
      throw new NotFoundException('Product not found');
    }

    return product;
  }

  // --- Admin/staff management endpoints ---

  // Unlike the public "products" list above, this includes inactive
  // (deleted) products and their inactive variants too, so staff can see
  // and restore something they deleted by mistake instead of it just
  // disappearing with no way back.
  @Auth('ADMIN', 'STAFF')
  @Get('admin/products')
  async getAdminProducts(@Query('q') q?: string) {
    return this.prisma.product.findMany({
      where: q ? { name: { contains: q, mode: 'insensitive' } } : undefined,
      include: { variants: true },
      orderBy: { name: 'asc' },
    });
  }

  @Auth('ADMIN', 'STAFF')
  @Post('categories')
  createCategory(@Body() dto: CategoryDto) {
    return this.prisma.category.create({
      data: { ...dto, slug: slugify(dto.name) },
    });
  }

  @Auth('ADMIN', 'STAFF')
  @Patch('categories/:id')
  updateCategory(@Param('id') id: string, @Body() dto: UpdateCategoryDto) {
    return this.prisma.category.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.name ? { slug: slugify(dto.name) } : {}),
      },
    });
  }

  @Auth('ADMIN', 'STAFF')
  @Post('products')
  async createProduct(@Body() dto: ProductDto) {
    // A product can only be billed in a store that has a StoreInventory row
    // for it, so create one (at zero stock) per store along with the product.
    const stores = await this.prisma.store.findMany({ select: { id: true } });
    return this.prisma.product.create({
      data: {
        ...dto,
        slug: slugify(dto.name),
        inventory: { create: stores.map((s) => ({ storeId: s.id })) },
      },
    });
  }

  @Auth('ADMIN', 'STAFF')
  @Patch('products/:id')
  updateProduct(@Param('id') id: string, @Body() dto: UpdateProductDto) {
    return this.prisma.product.update({
      where: { id },
      data: {
        ...dto,
        ...(dto.name ? { slug: slugify(dto.name) } : {}),
      },
    });
  }

  // A product that was never actually ordered is genuinely gone when
  // deleted — nothing references it, so there's nothing a real delete
  // could corrupt. One that HAS order history gets deactivated instead
  // (same as before): a real delete would either fail outright (OrderItem
  // restricts deleting its product) or, if forced, silently erase real
  // sales history. Either way the response says which happened so the
  // admin UI can tell the two apart instead of guessing.
  @Auth('ADMIN', 'STAFF')
  @Delete('products/:id')
  async deleteProduct(@Param('id') id: string) {
    const [orderCount, purchaseCount, wastageCount] = await Promise.all([
      this.prisma.orderItem.count({ where: { productId: id } }),
      this.prisma.purchase.count({ where: { productId: id } }),
      this.prisma.wastage.count({ where: { productId: id } }),
    ]);

    if (orderCount + purchaseCount + wastageCount > 0) {
      const product = await this.prisma.product.update({
        where: { id },
        data: { isActive: false },
      });
      return { ...product, hardDeleted: false };
    }

    await this.prisma.$transaction([
      this.prisma.stockMovement.deleteMany({ where: { inventory: { productId: id } } }),
      this.prisma.storeInventory.deleteMany({ where: { productId: id } }),
      this.prisma.product.delete({ where: { id } }), // cascades to its ProductVariant(s)
    ]);
    return { id, hardDeleted: true };
  }

  @Auth('ADMIN', 'STAFF')
  @Post('products/:id/variants')
  async createVariant(@Param('id') productId: string, @Body() dto: VariantDto) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new BadRequestException('Product not found');
    }

    // Stock is shared across a product's variants in one base unit (see
    // StoreInventory), so every variant has to use the same Unit — mixing
    // e.g. a KG variant and a PIECE variant on the same product would make
    // that shared pool meaningless (0.5 of what, exactly?).
    const existing = await this.prisma.productVariant.findFirst({
      where: { productId, isActive: true },
    });
    if (existing && existing.unit !== dto.unit) {
      throw new BadRequestException(
        `This product's other sizes are all in ${existing.unit}. Stock is shared across a ` +
          `product's sizes, so every size has to use the same unit — add this as ${existing.unit} instead.`,
      );
    }

    return this.prisma.productVariant.create({
      data: { ...dto, productId },
    });
  }

  // Vegetable prices move daily — this lets staff push a whole batch of new
  // prices in one request instead of saving each variant one at a time.
  // Registered ahead of the "variants/:id" route below so "bulk-price"
  // isn't swallowed as an :id.
  @Auth('ADMIN', 'STAFF')
  @Patch('variants/bulk-price')
  async bulkUpdatePrices(@Body() dto: BulkPriceUpdateDto) {
    return this.prisma.$transaction(
      dto.updates.map((u) =>
        this.prisma.productVariant.update({
          where: { id: u.id },
          data: { price: u.price, ...(u.mrp != null && { mrp: u.mrp }) },
        }),
      ),
    );
  }

  @Auth('ADMIN', 'STAFF')
  @Patch('variants/:id')
  updateVariant(@Param('id') id: string, @Body() dto: UpdateVariantDto) {
    return this.prisma.productVariant.update({
      where: { id },
      data: dto,
    });
  }
}

export { slugify };

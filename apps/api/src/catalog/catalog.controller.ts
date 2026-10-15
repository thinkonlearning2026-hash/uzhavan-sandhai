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

  @Get('products/:slug')
  async getProduct(@Param('slug') slug: string) {
    const product = await this.prisma.product.findUnique({
      where: { slug },
      include: { variants: { where: { isActive: true } } },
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
  createProduct(@Body() dto: ProductDto) {
    return this.prisma.product.create({
      data: { ...dto, slug: slugify(dto.name) },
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

  // "Delete" deactivates rather than removes the row — past orders still
  // reference this product's variants (OrderItem has no cascade), so a real
  // delete would either fail or silently corrupt order history. Deactivating
  // hides it from customers and the default admin list immediately, and
  // "admin/products" above still shows it for an undo.
  @Auth('ADMIN', 'STAFF')
  @Delete('products/:id')
  deleteProduct(@Param('id') id: string) {
    return this.prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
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

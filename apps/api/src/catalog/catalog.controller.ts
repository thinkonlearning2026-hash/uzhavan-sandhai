import {
  BadRequestException,
  Body,
  Controller,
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
        variants: {
          where: { isActive: true },
          include: storeId
            ? { inventory: { where: { storeId } } }
            : undefined,
        },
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

  @Auth('ADMIN', 'STAFF')
  @Post('products/:id/variants')
  async createVariant(@Param('id') productId: string, @Body() dto: VariantDto) {
    const product = await this.prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new BadRequestException('Product not found');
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

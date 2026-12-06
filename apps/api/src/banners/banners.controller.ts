import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Auth } from '../common/roles';
import { CreateBannerDto, UpdateBannerDto } from './dto';

@Controller('banners')
export class BannersController {
  constructor(private prisma: PrismaService) {}

  // Public (no login) — the customer app's and web storefront's home
  // screen carousel. storeId is optional: the web storefront doesn't
  // track one at all (single-store assumption), so this falls back to
  // the one store that exists rather than requiring every caller to
  // look it up first just for this.
  @Get('active')
  async active(@Query('storeId') storeId?: string, @Query('placement') placement?: string) {
    const resolvedStoreId = storeId || (await this.prisma.store.findFirst())?.id;
    if (!resolvedStoreId) return [];
    return this.prisma.heroBanner.findMany({
      // Defaults to the hero carousel so older app builds that don't
      // know about tiles keep getting exactly what they used to.
      where: {
        storeId: resolvedStoreId,
        isActive: true,
        placement: placement === 'TILE' ? 'TILE' : 'HERO',
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  // Admin management view — includes inactive slides too, so they can be
  // re-enabled instead of only ever adding new ones.
  @Auth('ADMIN')
  @Get()
  list(@Query('storeId') storeId: string, @Query('placement') placement?: string) {
    return this.prisma.heroBanner.findMany({
      where: { storeId, ...(placement && { placement }) },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Auth('ADMIN')
  @Post()
  async create(@Body() dto: CreateBannerDto) {
    if (!dto.imageUrl && !dto.title) {
      throw new BadRequestException('A slide needs either a photo or a title for a text design');
    }
    const sortOrder =
      dto.sortOrder ??
      ((await this.prisma.heroBanner.count({
        where: { storeId: dto.storeId, placement: dto.placement ?? 'HERO' },
      })) +
        1) *
        10;
    return this.prisma.heroBanner.create({
      data: {
        storeId: dto.storeId,
        imageUrl: dto.imageUrl,
        title: dto.title,
        subtitle: dto.subtitle,
        bgColor: dto.bgColor,
        placement: dto.placement ?? 'HERO',
        tag: dto.tag,
        linkType: dto.linkType,
        linkValue: dto.linkValue,
        sortOrder,
      },
    });
  }

  @Auth('ADMIN')
  @Patch(':id')
  async update(@Param('id') id: string, @Body() dto: UpdateBannerDto) {
    if (dto.imageUrl === null && dto.title === null) {
      throw new BadRequestException('A slide needs either a photo or a title for a text design');
    }
    return this.prisma.heroBanner.update({ where: { id }, data: dto });
  }

  @Auth('ADMIN')
  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.prisma.heroBanner.delete({ where: { id } });
  }
}

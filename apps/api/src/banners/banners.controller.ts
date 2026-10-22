import { BadRequestException, Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Auth } from '../common/roles';
import { CreateBannerDto, UpdateBannerDto } from './dto';

@Controller('banners')
export class BannersController {
  constructor(private prisma: PrismaService) {}

  // Public (no login) — the customer app's home screen carousel.
  @Get('active')
  active(@Query('storeId') storeId: string) {
    return this.prisma.heroBanner.findMany({
      where: { storeId, isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  // Admin management view — includes inactive slides too, so they can be
  // re-enabled instead of only ever adding new ones.
  @Auth('ADMIN')
  @Get()
  list(@Query('storeId') storeId: string) {
    return this.prisma.heroBanner.findMany({
      where: { storeId },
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
      ((await this.prisma.heroBanner.count({ where: { storeId: dto.storeId } })) + 1) * 10;
    return this.prisma.heroBanner.create({
      data: {
        storeId: dto.storeId,
        imageUrl: dto.imageUrl,
        title: dto.title,
        subtitle: dto.subtitle,
        bgColor: dto.bgColor,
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

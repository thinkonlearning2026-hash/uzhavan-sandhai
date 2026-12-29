import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { CreateAddressDto, UpdateAddressDto } from './dto';

// A customer's saved delivery addresses. Every route here is scoped to the
// logged-in user — nobody can read or edit someone else's address.
@Auth()
@Controller('addresses')
export class AddressesController {
  constructor(private prisma: PrismaService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.prisma.address.findMany({
      where: { userId: user.id },
      orderBy: [{ isDefault: 'desc' }, { label: 'asc' }],
    });
  }

  @Post()
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateAddressDto) {
    if (dto.isDefault) {
      await this.prisma.address.updateMany({
        where: { userId: user.id },
        data: { isDefault: false },
      });
    }
    return this.prisma.address.create({ data: { ...dto, userId: user.id } });
  }

  @Patch(':id')
  async update(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateAddressDto,
  ) {
    await this.ownAddressOrThrow(user, id);
    // "Set as default" alone is harmless; moving the address is not.
    if (Object.entries(dto).some(([key, value]) => key !== 'isDefault' && value !== undefined)) await this.notInUseOrThrow(id);
    if (dto.isDefault) {
      await this.prisma.address.updateMany({
        where: { userId: user.id },
        data: { isDefault: false },
      });
    }
    return this.prisma.address.update({ where: { id }, data: dto });
  }

  @Delete(':id')
  async remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    await this.ownAddressOrThrow(user, id);
    await this.notInUseOrThrow(id);
    await this.prisma.address.delete({ where: { id } });
    return { deleted: true };
  }

  // The rider reads the address from here, so it can't change or vanish
  // while an order is on its way to it.
  private async notInUseOrThrow(id: string) {
    const active = await this.prisma.order.count({
      where: { addressId: id, status: { notIn: ['DELIVERED', 'CANCELLED'] } },
    });
    if (active > 0) {
      throw new BadRequestException(
        'An order is on its way to this address. You can change it after the delivery.',
      );
    }
  }

  private async ownAddressOrThrow(user: AuthUser, id: string) {
    const address = await this.prisma.address.findUnique({ where: { id } });
    if (!address) throw new NotFoundException('Address not found');
    if (address.userId !== user.id) throw new ForbiddenException();
    return address;
  }
}

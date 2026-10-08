import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ReturnsService } from './returns.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { CreateReturnDto } from './dto';

@Auth('ADMIN', 'STAFF', 'BILLING')
@Controller('returns')
export class ReturnsController {
  constructor(private returns: ReturnsService) {}

  @Get('lookup/:number')
  lookup(
    @CurrentUser() user: AuthUser,
    @Param('number') number: string,
    @Query('storeId') storeId?: string,
  ) {
    return this.returns.findOrderByNumber(user, number, storeId);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query('storeId') storeId?: string) {
    return this.returns.list(user, storeId);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.returns.get(user, id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateReturnDto) {
    return this.returns.create(user, dto);
  }
}

import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { BroadcastAudience } from '@prisma/client';
import { BroadcastsService } from './broadcasts.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { CreateBroadcastDto } from './dto';

@Auth('ADMIN')
@Controller('broadcasts')
export class BroadcastsController {
  constructor(private broadcasts: BroadcastsService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBroadcastDto) {
    return this.broadcasts.create(user, dto);
  }

  @Get()
  list(@Query('storeId') storeId: string) {
    return this.broadcasts.list(storeId);
  }

  // Lets the compose screen show "this will reach ~N people" before the
  // admin commits to sending — same audience logic as the actual send.
  @Get('audience-count')
  async audienceCount(
    @Query('storeId') storeId: string,
    @Query('audience') audience: BroadcastAudience,
    @Query('categoryId') categoryId?: string,
  ) {
    const count = await this.broadcasts.audienceCount(storeId, audience, categoryId);
    return { count };
  }
}

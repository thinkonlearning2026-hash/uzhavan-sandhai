import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ShiftsService } from './shifts.service';
import { Auth, AuthUser } from '../common/roles';
import { CurrentUser } from '../common/current-user.decorator';
import { CloseShiftDto, StartShiftDto } from './dto';

@Auth('ADMIN', 'STAFF', 'BILLING')
@Controller('shifts')
export class ShiftsController {
  constructor(private shifts: ShiftsService) {}

  @Post('start')
  start(@CurrentUser() user: AuthUser, @Body() dto: StartShiftDto) {
    return this.shifts.start(user, dto);
  }

  @Get('current')
  current(@CurrentUser() user: AuthUser, @Query('storeId') storeId?: string) {
    return this.shifts.current(user, storeId);
  }

  @Patch(':id/close')
  close(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: CloseShiftDto) {
    return this.shifts.close(user, id, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthUser, @Query('storeId') storeId?: string) {
    return this.shifts.list(user, storeId);
  }
}

import { Module } from '@nestjs/common';
import { BroadcastsController } from './broadcasts.controller';
import { InboxController } from './inbox.controller';
import { BroadcastsService } from './broadcasts.service';

@Module({
  controllers: [BroadcastsController, InboxController],
  providers: [BroadcastsService],
})
export class BroadcastsModule {}

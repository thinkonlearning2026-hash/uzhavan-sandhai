import { Controller, Get, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// The customer-facing side of broadcasts: what the app's bell icon lists.
// Public (no login). Only broadcasts addressed to ALL customers appear here —
// segment-targeted ones (repeat / win-back / by category) are delivered as
// push notifications only, since there's no per-customer inbox to filter on.
@Controller('notifications')
export class InboxController {
  constructor(private prisma: PrismaService) {}

  @Get()
  async recent(@Query('storeId') storeId?: string) {
    const resolvedStoreId = storeId || (await this.prisma.store.findFirst())?.id;
    if (!resolvedStoreId) return [];
    return this.prisma.broadcast.findMany({
      where: {
        storeId: resolvedStoreId,
        status: 'SENT',
        audience: 'ALL',
        sentAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
      },
      select: { id: true, title: true, body: true, imageUrl: true, sentAt: true },
      orderBy: { sentAt: 'desc' },
      take: 30,
    });
  }
}

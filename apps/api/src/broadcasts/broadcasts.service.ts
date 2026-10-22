import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { BroadcastAudience, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/roles';
import { sendExpoPushNotification } from '../common/expo-push';
import { CreateBroadcastDto } from './dto';

const WINBACK_DAYS = 30;

@Injectable()
export class BroadcastsService {
  private readonly logger = new Logger(BroadcastsService.name);

  constructor(private prisma: PrismaService) {}

  async create(user: AuthUser, dto: CreateBroadcastDto) {
    if (dto.audience === 'CATEGORY' && !dto.categoryId) {
      throw new BadRequestException('Pick a category for a category-targeted notification');
    }

    const scheduledAt = dto.scheduledAt ? new Date(dto.scheduledAt) : null;
    const sendNow = !scheduledAt || scheduledAt <= new Date();

    const broadcast = await this.prisma.broadcast.create({
      data: {
        storeId: dto.storeId,
        title: dto.title,
        body: dto.body,
        imageUrl: dto.imageUrl,
        audience: dto.audience,
        categoryId: dto.audience === 'CATEGORY' ? dto.categoryId : null,
        scheduledAt,
        createdBy: user.id,
      },
    });

    if (sendNow) {
      return this.send(broadcast.id);
    }
    return broadcast;
  }

  list(storeId: string) {
    return this.prisma.broadcast.findMany({
      where: { storeId },
      include: { category: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async audienceCount(storeId: string, audience: BroadcastAudience, categoryId?: string) {
    const where = this.audienceWhere(storeId, audience, categoryId);
    return this.prisma.user.count({ where });
  }

  // Every minute, pick up any scheduled broadcast whose time has come —
  // covers the "send at a specific time" case; immediate sends never
  // touch this, they go out synchronously from create() above.
  @Cron('0 * * * * *')
  async sendDuePending() {
    const due = await this.prisma.broadcast.findMany({
      where: { status: 'PENDING', scheduledAt: { lte: new Date() } },
    });
    for (const b of due) {
      await this.send(b.id).catch((err) =>
        this.logger.error(`Failed to send broadcast ${b.id}: ${err}`),
      );
    }
  }

  private async send(broadcastId: string) {
    const broadcast = await this.prisma.broadcast.findUniqueOrThrow({ where: { id: broadcastId } });
    const recipients = await this.prisma.user.findMany({
      where: this.audienceWhere(broadcast.storeId, broadcast.audience, broadcast.categoryId ?? undefined),
      select: { pushToken: true },
    });

    await Promise.all(
      recipients.map((r) =>
        sendExpoPushNotification(r.pushToken!, broadcast.title, broadcast.body, {
          broadcastId: broadcast.id,
        }),
      ),
    );

    return this.prisma.broadcast.update({
      where: { id: broadcastId },
      data: { status: 'SENT', sentAt: new Date(), recipientCount: recipients.length },
    });
  }

  // Every audience option narrows down to "customers with a push token
  // set", plus whatever extra condition defines that segment — kept as
  // one Prisma where-clause builder so create()'s immediate send and
  // audienceCount()'s preview always agree on exactly who qualifies.
  private audienceWhere(
    storeId: string,
    audience: BroadcastAudience,
    categoryId?: string,
  ): Prisma.UserWhereInput {
    const base: Prisma.UserWhereInput = { role: 'CUSTOMER', pushToken: { not: null } };
    const winbackCutoff = new Date(Date.now() - WINBACK_DAYS * 24 * 60 * 60 * 1000);

    switch (audience) {
      case 'ALL':
        return base;
      case 'REPEAT':
        return {
          ...base,
          orders: { some: { storeId, status: { not: 'CANCELLED' } } },
        };
      case 'WINBACK':
        return {
          ...base,
          orders: { some: { storeId, status: { not: 'CANCELLED' } } },
          NOT: {
            orders: {
              some: { storeId, status: { not: 'CANCELLED' }, placedAt: { gte: winbackCutoff } },
            },
          },
        };
      case 'CATEGORY':
        return {
          ...base,
          orders: {
            some: {
              storeId,
              status: { not: 'CANCELLED' },
              items: { some: { product: { categoryId } } },
            },
          },
        };
    }
  }
}

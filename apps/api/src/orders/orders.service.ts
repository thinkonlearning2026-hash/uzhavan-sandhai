import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { OrderSource, OrderStatus, PaymentMethod, Prisma, Role } from '@prisma/client';
import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/roles';
import { distanceKm, nearestServingStore } from '../stores/delivery-area';
import { RazorpayService } from '../payments/razorpay.service';
import { validateCoupon, incrementCouponUsage } from '../coupons/coupon.util';
import { sendExpoPushNotification } from '../common/expo-push';
import {
  CreateOnlineOrderDto,
  CreatePosOrderDto,
  OrderItemInput,
  QuoteDto,
  UpdateOrderStatusDto,
} from './dto';

// A rider holding this many active deliveries (assigned but not yet
// DELIVERED/CANCELLED) at once can't be assigned another — prevents an
// admin from accidentally stacking a pile of orders onto one person and
// the rider losing track of which is which. Riders are in-house staff in
// v1, not gig workers juggling a self-chosen queue, so a firm cap is the
// right default; raise it per store later if a rider can genuinely
// batch more deliveries on one trip.
const MAX_CONCURRENT_DELIVERIES_PER_RIDER = 3;

// How close a new order's address has to be to one of a rider's existing
// active deliveries to count as "on the way" and get batched onto that
// same trip, rather than treated as needing a rider of its own. Dindigul
// is a small town — 1.5km covers "same neighbourhood" without reaching
// into a genuinely different part of town.
const BATCH_RADIUS_KM = 1.5;

const ONLINE_METHODS: PaymentMethod[] = [PaymentMethod.RAZORPAY, PaymentMethod.COD];
const POS_METHODS: PaymentMethod[] = [
  PaymentMethod.CASH,
  PaymentMethod.UPI_COUNTER,
  PaymentMethod.CARD_COUNTER,
];

const ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PACKED', 'CANCELLED'],
  PACKED: ['OUT_FOR_DELIVERY', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};

function generateOtp(): string {
  return randomInt(0, 10000).toString().padStart(4, '0');
}

// Delivery is free from the store's threshold up, a flat fee below it.
function deliveryFeeFor(
  store: { freeDeliveryAboveAmount: number; flatDeliveryFee: number },
  payable: number,
): number {
  return payable < store.freeDeliveryAboveAmount ? store.flatDeliveryFee : 0;
}

type OrderWithItems = Prisma.OrderGetPayload<{ include: { items: true } }>;

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private prisma: PrismaService,
    private razorpay: RazorpayService,
  ) {}

  async createOnline(user: AuthUser, dto: CreateOnlineOrderDto) {
    if (!ONLINE_METHODS.includes(dto.paymentMethod)) {
      throw new BadRequestException('Invalid payment method for an online order');
    }

    const address = await this.prisma.address.findUnique({ where: { id: dto.addressId } });
    if (!address || address.userId !== user.id) {
      throw new NotFoundException('Address not found');
    }
    if (address.lat == null || address.lng == null) {
      throw new BadRequestException('This address is missing a location pin');
    }

    const stores = await this.prisma.store.findMany({ where: { isOpen: true } });
    const nearest = nearestServingStore(stores, address.lat, address.lng);

    if (!nearest) {
      throw new BadRequestException('This address is outside our delivery area');
    }

    return this.createOrder({
      storeId: nearest.store.id,
      source: OrderSource.ONLINE,
      customerId: user.id,
      addressId: address.id,
      items: dto.items,
      paymentMethod: dto.paymentMethod,
      couponCode: dto.couponCode,
    });
  }

  // What a cart would cost right now, without ordering it: today's prices,
  // which items can't be supplied, the coupon, and the delivery fee. The
  // app shows this so the customer sees the real total before paying.
  async quote(dto: QuoteDto) {
    const store = await this.prisma.store.findUnique({ where: { id: dto.storeId } });
    if (!store) throw new NotFoundException('Store not found');

    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: dto.items.map((i) => i.variantId) } },
      include: { product: { include: { inventory: { where: { storeId: store.id } } } } },
    });
    const byId = new Map(variants.map((v) => [v.id, v]));

    // Pack sizes of one product share its stock, so count it down line by line.
    const left = new Map<string, number>();
    const items = dto.items.map((line) => {
      const variant = byId.get(line.variantId);
      const inv = variant?.product.inventory[0];
      if (!variant || !variant.isActive || !variant.product.isActive || !inv || !inv.isListed) {
        return { variantId: line.variantId, available: false, unitPrice: 0, mrp: 0, lineTotal: 0 };
      }
      const free = left.get(variant.productId) ?? inv.stock.toNumber() - inv.reserved.toNumber();
      const baseQty = line.qty * variant.unitQty.toNumber();
      const available = free >= baseQty;
      if (available) left.set(variant.productId, free - baseQty);
      return {
        variantId: line.variantId,
        available,
        unitPrice: variant.price,
        mrp: variant.mrp,
        lineTotal: Math.round(variant.price * line.qty),
      };
    });

    const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
    let discount = 0;
    let couponError: string | null = null;
    if (dto.couponCode) {
      try {
        discount = (await validateCoupon(this.prisma, dto.couponCode, subtotal)).discount;
      } catch (err) {
        if (!(err instanceof BadRequestException)) throw err;
        couponError = err.message;
      }
    }
    const deliveryFee = deliveryFeeFor(store, subtotal - discount);
    return {
      items,
      subtotal,
      discount,
      couponError,
      deliveryFee,
      total: subtotal - discount + deliveryFee,
    };
  }

  // A customer calling off their own order. Only until it's packed, and only
  // cash-on-delivery: one already paid online needs a refund by the shop.
  async cancelOwn(user: AuthUser, orderId: string) {
    const cancelled = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
      if (!order || order.customerId !== user.id || order.source !== OrderSource.ONLINE) {
        throw new NotFoundException('Order not found');
      }
      if (order.paymentMethod !== PaymentMethod.COD) {
        throw new BadRequestException('Please call the shop to cancel an order paid online');
      }
      // Claims the order in one statement, so a double tap or the shop
      // packing it at the same moment can't return the stock twice.
      const claimed = await tx.order.updateMany({
        where: { id: orderId, status: { in: ['PLACED', 'CONFIRMED'] } },
        data: { status: 'CANCELLED' },
      });
      if (claimed.count === 0) {
        throw new BadRequestException(
          'This order can no longer be cancelled here. Please call the shop.',
        );
      }
      await this.restockOrRelease(tx, order);
      return tx.order.findUniqueOrThrow({ where: { id: orderId } });
    });
    this.notifyCustomerOfStatus(user.id, 'CANCELLED', cancelled.number, orderId);
    return cancelled;
  }

  async createPos(user: AuthUser, dto: CreatePosOrderDto) {
    if (!POS_METHODS.includes(dto.paymentMethod)) {
      throw new BadRequestException('Invalid payment method for a counter sale');
    }
    const storeId = this.resolveStore(user, dto.storeId);
    const customer = await this.findOrCreateCustomer(
      dto.customerPhone,
      dto.customerName,
      dto.customerAddress,
    );
    return this.createOrder({
      storeId,
      source: OrderSource.POS,
      customerId: customer.id,
      addressId: null,
      items: dto.items,
      paymentMethod: dto.paymentMethod,
      couponCode: dto.couponCode,
      cashierId: user.id,
      finalAmount: dto.finalAmount,
      ignoreNegotiationLimit: user.role === 'ADMIN',
    });
  }

  // Counter sales key customers by phone number, not login — most
  // walk-in customers have never logged into the customer app. A repeat
  // number just reattaches to their existing account and history; the
  // name/address typed in at the counter only fills in whatever that
  // account doesn't already have on file, so an old record never gets
  // silently overwritten by a one-off typo.
  private async findOrCreateCustomer(phone: string, name: string, address: string) {
    const existing = await this.prisma.user.findUnique({ where: { phone } });
    if (!existing) {
      return this.prisma.user.create({
        data: { phone, name, address, role: Role.CUSTOMER },
      });
    }
    const patch: { name?: string; address?: string } = {};
    if (!existing.name) patch.name = name;
    if (!existing.address) patch.address = address;
    if (Object.keys(patch).length === 0) return existing;
    return this.prisma.user.update({ where: { id: existing.id }, data: patch });
  }

  // Lets the POS auto-fill a repeat customer's name/address as soon as the
  // cashier finishes typing their phone number.
  async lookupCustomer(phone: string) {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    return user ? { name: user.name, phone: user.phone, address: user.address } : null;
  }

  async list(user: AuthUser, filters: { status?: string; storeId?: string }) {
    const status = filters.status as OrderStatus | undefined;

    if (user.role === 'CUSTOMER') {
      return this.prisma.order.findMany({
        where: { customerId: user.id, ...(status && { status }) },
        orderBy: { placedAt: 'desc' },
        include: { items: true, delivery: true },
      });
    }

    const storeId = this.resolveStore(user, filters.storeId);
    return this.prisma.order.findMany({
      where: { storeId, ...(status && { status }) },
      orderBy: { placedAt: 'desc' },
      include: {
        items: true,
        delivery: true,
        customer: { select: { name: true, phone: true } },
      },
    });
  }

  async get(user: AuthUser, id: string) {
    const order = await this.prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        payments: true,
        delivery: { include: { rider: { include: { user: true } } } },
        address: true,
        customer: true,
        store: true,
      },
    });
    if (!order) throw new NotFoundException('Order not found');

    if (user.role === 'CUSTOMER' && order.customerId !== user.id) {
      throw new ForbiddenException();
    }
    if (user.role !== 'CUSTOMER' && user.role !== 'ADMIN' && order.storeId !== user.storeId) {
      throw new ForbiddenException();
    }
    return order;
  }

  // The rider's live position for a customer's order, plus a straight-line
  // distance/ETA — not a road-based one, since that needs a paid routing
  // API (Google Directions/Distance Matrix) this project isn't using yet.
  // Only meaningful once the order is actually out for delivery and a rider
  // has a GPS fix; otherwise there's nothing to show.
  async tracking(user: AuthUser, orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { delivery: { include: { rider: { include: { user: true } } } }, address: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (user.role === 'CUSTOMER' && order.customerId !== user.id) {
      throw new ForbiddenException();
    }

    const rider = order.delivery?.rider;
    const dest = order.address;
    const hasFix =
      order.status === 'OUT_FOR_DELIVERY' &&
      rider?.lat != null &&
      rider?.lng != null &&
      dest?.lat != null &&
      dest?.lng != null;

    if (!hasFix) {
      return { available: false as const };
    }

    const km = distanceKm(rider!.lat as number, rider!.lng as number, dest!.lat as number, dest!.lng as number);
    // Average two-wheeler speed for in-town delivery, accounting for
    // traffic/stops — not a precise figure, just enough to turn a distance
    // into a rough "~N mins away".
    const AVG_SPEED_KMH = 18;
    const etaMinutes = Math.max(1, Math.round((km / AVG_SPEED_KMH) * 60));

    return {
      available: true as const,
      rider: { name: rider!.user.name, lat: rider!.lat, lng: rider!.lng },
      distanceKm: Math.round(km * 10) / 10,
      etaMinutes,
    };
  }

  async updateStatus(user: AuthUser, orderId: string, dto: UpdateOrderStatusDto) {
    let customerId: string | null = null;
    let orderNumber = '';

    const updated = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true, delivery: true },
      });
      if (!order) throw new NotFoundException('Order not found');
      customerId = order.customerId;
      orderNumber = order.number;
      if (user.role !== 'ADMIN' && order.storeId !== user.storeId) {
        throw new ForbiddenException('Not your store');
      }

      const target = dto.status as OrderStatus;
      if (!ALLOWED_TRANSITIONS[order.status].includes(target)) {
        throw new BadRequestException(`Cannot move an order from ${order.status} to ${target}`);
      }
      if (target === 'OUT_FOR_DELIVERY' && !order.delivery?.riderId) {
        throw new BadRequestException('Assign a rider before marking out for delivery');
      }

      // Claim the move first: if the customer cancelled a moment ago, this
      // matches nothing, instead of packing a cancelled order.
      const claimed = await tx.order.updateMany({
        where: { id: orderId, status: order.status },
        data: { status: target },
      });
      if (claimed.count === 0) {
        throw new BadRequestException('This order was just updated. Refresh and try again.');
      }

      if (target === 'CANCELLED') {
        await this.restockOrRelease(tx, order);
      }

      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          status: target,
          ...(target === 'DELIVERED' &&
            order.paymentMethod === 'COD' && { paymentStatus: 'PAID' as const }),
        },
      });

      if (target === 'OUT_FOR_DELIVERY') {
        await tx.delivery.update({ where: { orderId }, data: { pickedUpAt: new Date() } });
      }
      if (target === 'DELIVERED') {
        await tx.delivery.update({ where: { orderId }, data: { deliveredAt: new Date() } });
        if (order.paymentMethod === 'COD') {
          await tx.payment.updateMany({ where: { orderId }, data: { status: 'PAID' } });
        }
      }

      // An order is only worth handing to a rider once it's packed and
      // ready to go out. If staff haven't already picked someone, try to
      // find one automatically so packing isn't blocked on a human
      // remembering to open the rider dropdown. This never throws — if no
      // rider is free, the order just stays unassigned for a staff member
      // to assign by hand, same as before this existed.
      if (target === 'PACKED' && !order.delivery?.riderId) {
        await this.tryAutoAssignRider(tx, orderId, order.storeId);
      }

      return updated;
    });

    if (customerId) {
      this.notifyCustomerOfStatus(customerId, updated.status, orderNumber, orderId);
    }

    return updated;
  }

  private readonly STATUS_PUSH_MESSAGES: Partial<Record<OrderStatus, string>> = {
    CONFIRMED: 'Your order has been confirmed and is being prepared.',
    PACKED: 'Your order has been packed and will be out for delivery soon.',
    OUT_FOR_DELIVERY: 'Your order is out for delivery!',
    DELIVERED: 'Your order has been delivered. Enjoy!',
    CANCELLED: 'Your order has been cancelled.',
  };

  private async notifyCustomerOfStatus(
    customerId: string,
    status: OrderStatus,
    orderNumber: string,
    orderId: string,
  ) {
    const message = this.STATUS_PUSH_MESSAGES[status];
    if (!message) return;
    const customer = await this.prisma.user.findUnique({ where: { id: customerId } });
    if (!customer?.pushToken) return;
    sendExpoPushNotification(customer.pushToken, `Order #${orderNumber}`, message, { orderId });
  }

  // Picks who delivers a newly packed order — the same idea Swiggy/
  // Zomato/Blinkit use: prefer a rider who already has an active delivery
  // near this one (so both go out on the one trip instead of sending a
  // second rider across town for an order that was basically on the way),
  // and only fall back to plain least-busy load-balancing when nobody's
  // route is actually nearby.
  private async tryAutoAssignRider(
    tx: Prisma.TransactionClient,
    orderId: string,
    storeId: string,
  ) {
    const newOrder = await tx.order.findUnique({
      where: { id: orderId },
      include: { address: true },
    });
    const newAddress = newOrder?.address;

    const onlineRiders = await tx.rider.findMany({ where: { storeId, isOnline: true } });
    if (onlineRiders.length === 0) return;

    const loads = await Promise.all(
      onlineRiders.map(async (rider) => {
        const activeDeliveries = await tx.delivery.findMany({
          where: {
            riderId: rider.id,
            order: { status: { in: ['CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY'] } },
          },
          include: { order: { include: { address: true } } },
        });

        // How close this rider's nearest active delivery is to the new
        // order — null if they have none in progress, or there's no
        // coordinate on one side to compare.
        let nearestKm: number | null = null;
        if (newAddress?.lat != null && newAddress?.lng != null) {
          for (const d of activeDeliveries) {
            const addr = d.order.address;
            if (addr?.lat == null || addr?.lng == null) continue;
            const dist = distanceKm(newAddress.lat, newAddress.lng, addr.lat, addr.lng);
            if (nearestKm === null || dist < nearestKm) nearestKm = dist;
          }
        }

        return { rider, activeCount: activeDeliveries.length, nearestKm };
      }),
    );

    const eligible = loads.filter((l) => l.activeCount < MAX_CONCURRENT_DELIVERIES_PER_RIDER);
    if (eligible.length === 0) {
      this.logger.warn(`No rider available to auto-assign for order ${orderId} (store ${storeId})`);
      return;
    }

    const batchCandidates = eligible
      .filter((l) => l.nearestKm !== null && l.nearestKm <= BATCH_RADIUS_KM)
      .sort((a, b) => a.nearestKm! - b.nearestKm!);

    const best = batchCandidates[0] ?? eligible.sort((a, b) => a.activeCount - b.activeCount)[0];

    await tx.delivery.update({
      where: { orderId },
      data: { riderId: best.rider.id, assignedAt: new Date() },
    });
  }

  async assignRider(user: AuthUser, orderId: string, riderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { delivery: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (user.role !== 'ADMIN' && order.storeId !== user.storeId) {
      throw new ForbiddenException('Not your store');
    }
    if (!['CONFIRMED', 'PACKED'].includes(order.status)) {
      throw new BadRequestException('Rider can only be assigned once the order is confirmed');
    }
    if (!order.delivery) {
      throw new BadRequestException('This order has no delivery to assign a rider to');
    }

    const rider = await this.prisma.rider.findUnique({ where: { id: riderId } });
    if (!rider || rider.storeId !== order.storeId) {
      throw new BadRequestException('Rider does not belong to this store');
    }

    const activeCount = await this.prisma.delivery.count({
      where: {
        riderId,
        order: { status: { in: ['CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY'] } },
      },
    });
    if (activeCount >= MAX_CONCURRENT_DELIVERIES_PER_RIDER) {
      throw new BadRequestException(
        `This rider already has ${activeCount} active deliveries (max ${MAX_CONCURRENT_DELIVERIES_PER_RIDER} at once). Assign a different rider or wait for one of theirs to complete.`,
      );
    }

    const updated = await this.prisma.delivery.update({
      where: { orderId },
      data: { riderId, assignedAt: new Date() },
    });

    if (rider.pushToken) {
      sendExpoPushNotification(
        rider.pushToken,
        'New delivery assigned',
        `Order #${order.number} is ready for you to pick up.`,
        { orderId: order.id },
      );
    }

    return updated;
  }

  // --- internals ---

  private resolveStore(user: AuthUser, requested?: string): string {
    if (user.role === 'ADMIN') {
      if (!requested) throw new BadRequestException('storeId is required');
      return requested;
    }
    if (!user.storeId) throw new BadRequestException('User is not assigned to a store');
    if (requested && requested !== user.storeId) {
      throw new ForbiddenException('Not your store');
    }
    return user.storeId;
  }

  private async createOrder(input: {
    storeId: string;
    source: OrderSource;
    customerId: string | null;
    addressId: string | null;
    items: OrderItemInput[];
    paymentMethod: PaymentMethod;
    couponCode?: string;
    cashierId?: string;
    finalAmount?: number;
    ignoreNegotiationLimit?: boolean;
  }) {
    if (input.items.length === 0) {
      throw new BadRequestException('Order must have at least one item');
    }

    const isPos = input.source === OrderSource.POS;
    // POS sales and cash-on-delivery orders aren't gated by an online
    // payment, so their stock is deducted immediately. A Razorpay order
    // only reserves stock until the payment is confirmed — see
    // payments/confirm-payment.ts.
    const immediateSale = isPos || input.paymentMethod !== PaymentMethod.RAZORPAY;

    let attempt = 0;
    for (;;) {
      try {
        const order = await this.prisma.$transaction(async (tx) => {
          const store = await tx.store.findUniqueOrThrow({ where: { id: input.storeId } });

          const variantIds = input.items.map((item) => item.variantId);
          const variants = await tx.productVariant.findMany({
            where: { id: { in: variantIds } },
            include: { product: true },
          });
          const variantById = new Map(variants.map((v) => [v.id, v]));

          const productIds = [...new Set(variants.map((v) => v.productId))];
          const inventories = await tx.storeInventory.findMany({
            where: { storeId: input.storeId, productId: { in: productIds } },
          });
          // Stock is shared per product now, so two lines for different
          // pack sizes of the same product (e.g. "500g" and "1kg" Tomato in
          // one cart) must resolve to the same inventory row — each line's
          // raw UPDATE below still re-checks the current total within this
          // same transaction, so that's safe even sequentially.
          const invByProduct = new Map(inventories.map((inv) => [inv.productId, inv]));

          let subtotal = 0;
          const itemsToCreate: Prisma.OrderItemCreateWithoutOrderInput[] = [];

          for (const line of input.items) {
            const variant = variantById.get(line.variantId);
            const inv = variant && invByProduct.get(variant.productId);
            if (!variant || !variant.isActive || !inv || !inv.isListed) {
              throw new BadRequestException(`Item not available: ${line.variantId}`);
            }

            // How much of the product's shared (base-unit) stock this line
            // actually consumes — selling two "500g" packs takes 1kg out of
            // Tomato's shared kg stock, not "2" out of some 500g-only pool.
            const baseQty = line.qty * variant.unitQty.toNumber();

            // Guard the stock change atomically in the database itself —
            // comparing `stock`/`reserved` against the requested qty has to
            // happen in the same statement as the update, otherwise two
            // concurrent orders could both pass a check done in JS first.
            if (immediateSale) {
              const affected = await tx.$executeRaw`
                UPDATE "StoreInventory" SET stock = stock - ${baseQty}
                WHERE id = ${inv.id} AND stock >= ${baseQty}
              `;
              if (affected === 0) {
                throw new BadRequestException(
                  `Not enough stock for ${variant.product.name} (${variant.label})`,
                );
              }
            } else {
              const affected = await tx.$executeRaw`
                UPDATE "StoreInventory" SET reserved = reserved + ${baseQty}
                WHERE id = ${inv.id} AND (stock - reserved) >= ${baseQty}
              `;
              if (affected === 0) {
                throw new BadRequestException(
                  `Not enough stock for ${variant.product.name} (${variant.label})`,
                );
              }
            }

            const lineTotal = Math.round(variant.price * line.qty);
            subtotal += lineTotal;

            itemsToCreate.push({
              variant: { connect: { id: variant.id } },
              product: { connect: { id: variant.productId } },
              nameSnapshot: `${variant.product.name} (${variant.label})`,
              qty: line.qty,
              baseQty,
              unitPrice: variant.price,
              gstPercent: variant.gstPercent,
              lineTotal,
            });

            if (immediateSale) {
              await tx.stockMovement.create({
                data: {
                  inventoryId: inv.id,
                  delta: -baseQty,
                  reason: isPos ? 'POS_SALE' : 'ONLINE_SALE',
                  refType: 'Order',
                  createdBy: input.cashierId ?? input.customerId ?? undefined,
                },
              });
            }
          }

          let discount = 0;
          let couponId: string | undefined;
          if (input.couponCode) {
            const coupon = await validateCoupon(tx, input.couponCode, subtotal);
            discount = coupon.discount;
            couponId = coupon.id;
          }

          // Bargaining at the counter: the cashier sends the amount agreed
          // and the difference is recorded as a discount, so the bill, the
          // cash drawer and the reports all use what was really collected.
          let negotiatedDiscount = 0;
          if (input.finalAmount !== undefined) {
            const payable = subtotal - discount;
            negotiatedDiscount = payable - input.finalAmount;
            if (negotiatedDiscount < 0) {
              throw new BadRequestException(
                `The agreed amount is more than the bill total (Rs. ${(payable / 100).toFixed(2)})`,
              );
            }
            const limit = store.maxNegotiationPercent;
            if (limit != null && !input.ignoreNegotiationLimit) {
              const most = Math.floor((payable * limit) / 100);
              if (negotiatedDiscount > most) {
                throw new BadRequestException(
                  `You can reduce this bill by at most ${limit}% — not below Rs. ${((payable - most) / 100).toFixed(2)}`,
                );
              }
            }
            discount += negotiatedDiscount;
          }

          const deliveryFee =
            input.source === OrderSource.ONLINE ? deliveryFeeFor(store, subtotal - discount) : 0;
          const total = subtotal - discount + deliveryFee;

          // Invoice-style order numbers: <store code>-<O|B><yymmdd>-<seq>.
          // Uniqueness is ultimately enforced by the DB constraint on
          // `number`; a collision here just triggers a retry below.
          const prefix = `${store.code}-${isPos ? 'B' : 'O'}${new Date()
            .toISOString()
            .slice(2, 10)
            .replace(/-/g, '')}`;
          const seq = await tx.order.count({ where: { number: { startsWith: prefix } } });
          const number = `${prefix}-${String(seq + 1).padStart(4, '0')}`;

          const createdOrder = await tx.order.create({
            data: {
              number,
              source: input.source,
              storeId: input.storeId,
              customerId: input.customerId ?? undefined,
              cashierId: input.cashierId ?? undefined,
              addressId: input.addressId ?? undefined,
              status: isPos
                ? 'DELIVERED'
                : input.paymentMethod === 'RAZORPAY'
                  ? 'PLACED'
                  : 'CONFIRMED',
              subtotal,
              discount,
              negotiatedDiscount,
              deliveryFee,
              tax: 0,
              total,
              couponId,
              paymentMethod: input.paymentMethod,
              paymentStatus: isPos ? 'PAID' : 'PENDING',
              items: { create: itemsToCreate },
              payments: {
                create: {
                  method: input.paymentMethod,
                  status: isPos ? 'PAID' : 'PENDING',
                  amount: total,
                },
              },
            },
            include: { items: true, payments: true, customer: true },
          });

          // In-store sales are handed over at the counter; there's nothing
          // to deliver, so no Delivery row is created for them.
          if (!isPos) {
            await tx.delivery.create({
              data: { orderId: createdOrder.id, otp: generateOtp() },
            });
          }

          if (couponId) {
            await incrementCouponUsage(tx, couponId);
          }

          return createdOrder;
        });

        if (!isPos && input.paymentMethod === PaymentMethod.RAZORPAY) {
          return this.attachRazorpayOrder(order);
        }
        return { order, razorpay: null };
      } catch (err) {
        const isOrderNumberClash =
          err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';
        if (isOrderNumberClash && attempt < 2) {
          attempt += 1;
          continue;
        }
        throw err;
      }
    }
  }

  private async attachRazorpayOrder(
    order: Prisma.OrderGetPayload<{ include: { payments: true } }>,
  ) {
    const rzp = await this.razorpay.createOrder(order.total, order.number);
    if (!rzp) {
      this.logger.warn(`Razorpay not configured — order ${order.number} created unpaid`);
      return { order, razorpay: null, razorpayError: 'Payment gateway not configured yet' };
    }

    const payment = order.payments[0];
    await this.prisma.payment.update({
      where: { id: payment.id },
      data: { razorpayOrderId: rzp.id },
    });

    return {
      order,
      razorpay: {
        orderId: rzp.id,
        amount: rzp.amount,
        currency: rzp.currency,
        keyId: this.razorpay.publicKeyId,
      },
    };
  }

  private async restockOrRelease(tx: Prisma.TransactionClient, order: OrderWithItems) {
    // Was stock already deducted for this order, or only reserved? Only an
    // unpaid Razorpay order is still in the "reserved" state; everything
    // else (POS, COD, a paid Razorpay order) already took real stock.
    const stockAlreadyDeducted = !(
      order.paymentMethod === 'RAZORPAY' && order.paymentStatus === 'PENDING'
    );

    for (const item of order.items) {
      // baseQty (snapshotted at order time) is how much of the product's
      // shared stock this line actually took — not item.qty, which is just
      // "how many packs", and a pack's size could in principle have
      // changed since.
      const baseQty = item.baseQty.toNumber();
      if (stockAlreadyDeducted) {
        await tx.$executeRaw`
          UPDATE "StoreInventory" SET stock = stock + ${baseQty}
          WHERE "storeId" = ${order.storeId} AND "productId" = ${item.productId}
        `;
      } else {
        await tx.$executeRaw`
          UPDATE "StoreInventory" SET reserved = reserved - ${baseQty}
          WHERE "storeId" = ${order.storeId} AND "productId" = ${item.productId}
        `;
      }

      const inv = await tx.storeInventory.findUnique({
        where: { storeId_productId: { storeId: order.storeId, productId: item.productId } },
      });
      if (inv) {
        await tx.stockMovement.create({
          data: {
            inventoryId: inv.id,
            delta: stockAlreadyDeducted ? baseQty : 0,
            reason: stockAlreadyDeducted ? 'RETURN' : 'RESERVE_RELEASE',
            refType: 'Order',
            refId: order.id,
            note: 'Order cancelled',
          },
        });
      }
    }

    if (order.paymentStatus === 'PAID') {
      await tx.payment.updateMany({ where: { orderId: order.id }, data: { status: 'REFUNDED' } });
      // TODO: call Razorpay's refund API here once a refund policy is defined.
    }
  }
}

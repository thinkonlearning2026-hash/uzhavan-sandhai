import { PrismaClient } from '@prisma/client';

// Marks a Razorpay payment as captured, confirms its order, and converts
// the order's reserved stock into an actual sale. Safe to call more than
// once for the same payment — it's a no-op once already marked PAID — since
// both the client-confirm endpoint and the webhook can race to call this
// for the same successful payment.
export async function confirmRazorpayPayment(
  prisma: PrismaClient,
  razorpayOrderId: string,
  razorpayPaymentId: string,
) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({
      where: { razorpayOrderId },
      include: { order: { include: { items: true } } },
    });
    if (!payment) {
      return { ok: false, reason: 'No order found for this Razorpay order id' };
    }
    if (payment.status === 'PAID') {
      return { ok: true, already: true };
    }

    await tx.payment.update({
      where: { id: payment.id },
      data: { status: 'PAID', razorpayPaymentId },
    });
    await tx.order.update({
      where: { id: payment.orderId },
      data: { paymentStatus: 'PAID', status: 'CONFIRMED' },
    });

    for (const item of payment.order.items) {
      // baseQty, not qty — stock is shared per product (in its base unit)
      // across pack sizes, not counted per variant. See OrderItem.baseQty.
      const baseQty = item.baseQty.toNumber();
      await tx.$executeRaw`
        UPDATE "StoreInventory"
        SET stock = stock - ${baseQty}, reserved = reserved - ${baseQty}
        WHERE "storeId" = ${payment.order.storeId} AND "productId" = ${item.productId}
      `;
      const inventory = await tx.storeInventory.findUnique({
        where: {
          storeId_productId: { storeId: payment.order.storeId, productId: item.productId },
        },
      });
      if (inventory) {
        await tx.stockMovement.create({
          data: {
            inventoryId: inventory.id,
            delta: -baseQty,
            reason: 'ONLINE_SALE',
            refType: 'Order',
            refId: payment.orderId,
          },
        });
      }
    }

    return { ok: true };
  });
}

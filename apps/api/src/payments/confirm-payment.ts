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
      const qty = item.qty.toNumber();
      await tx.$executeRaw`
        UPDATE "StoreInventory"
        SET stock = stock - ${qty}, reserved = reserved - ${qty}
        WHERE "storeId" = ${payment.order.storeId} AND "variantId" = ${item.variantId}
      `;
      const inventory = await tx.storeInventory.findUnique({
        where: {
          storeId_variantId: { storeId: payment.order.storeId, variantId: item.variantId },
        },
      });
      if (inventory) {
        await tx.stockMovement.create({
          data: {
            inventoryId: inventory.id,
            delta: -qty,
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

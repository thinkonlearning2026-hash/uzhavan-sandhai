import { BadRequestException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';

type Tx = Prisma.TransactionClient | PrismaClient;

// Validates a coupon code against the current subtotal and returns the
// discount to apply, in paise. Throws a friendly error if the code doesn't
// exist, isn't active, is outside its date range, has hit its usage limit,
// or the order doesn't meet its minimum.
export async function validateCoupon(tx: Tx, code: string, subtotal: number) {
  const coupon = await tx.coupon.findUnique({ where: { code: code.toUpperCase() } });
  const now = new Date();

  if (
    !coupon ||
    !coupon.isActive ||
    now < coupon.validFrom ||
    now > coupon.validTo ||
    (coupon.usageLimit != null && coupon.usedCount >= coupon.usageLimit)
  ) {
    throw new BadRequestException('Coupon is not valid');
  }
  if (subtotal < coupon.minOrder) {
    throw new BadRequestException(
      `This coupon needs a minimum order of ₹${(coupon.minOrder / 100).toFixed(2)}`,
    );
  }

  let discount = 0;
  if (coupon.percentOff) {
    discount = Math.round((subtotal * coupon.percentOff) / 100);
    if (coupon.maxDiscount != null) {
      discount = Math.min(discount, coupon.maxDiscount);
    }
  } else if (coupon.flatOff) {
    discount = coupon.flatOff;
  }
  discount = Math.min(discount, subtotal);

  return { id: coupon.id, discount };
}

// Marks a coupon as used. Called once its order has actually been created.
export async function incrementCouponUsage(tx: Tx, couponId: string) {
  await tx.coupon.update({ where: { id: couponId }, data: { usedCount: { increment: 1 } } });
}

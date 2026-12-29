interface BillLike {
  subtotal: number;
  discount: number;
  items: { id: string; lineTotal: number }[];
}

// What was really paid for each line of a bill, in paise: the bill-level
// discount (coupon or negotiated) shared across the lines by value. The
// results always add up to exactly subtotal - discount.
export function netLineAmounts(order: BillLike): Map<string, number> {
  const paid = order.subtotal - order.discount;
  const result = new Map<string, number>();
  let gross = 0;
  let allocated = 0;
  for (const item of [...order.items].sort((a, b) => a.id.localeCompare(b.id))) {
    gross += item.lineTotal;
    const upTo = order.subtotal > 0 ? Math.round((gross * paid) / order.subtotal) : 0;
    result.set(item.id, upTo - allocated);
    allocated = upTo;
  }
  return result;
}

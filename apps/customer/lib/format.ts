// All prices from the API are in paise (Int). Format as rupees for display.
export function formatPaise(paise: number): string {
  const rupees = paise / 100;
  const hasFraction = Math.round(rupees * 100) % 100 !== 0;
  return `₹${rupees.toLocaleString('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function discountPercent(mrp: number, price: number): number {
  if (mrp <= price || mrp <= 0) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

// For a weighed product's cart line, qty is a fraction of the variant's
// unitQty (in kg) — this turns that back into a human "250 g" / "1.5 kg"
// label instead of showing the raw decimal multiplier.
export function formatWeighedQty(qty: number, unitQty: string): string {
  const grams = Math.round(qty * Number(unitQty) * 1000);
  if (grams < 1000) return `${grams} g`;
  return `${Math.round((grams / 1000) * 100) / 100} kg`;
}

export const STATUS_LABELS: Record<string, string> = {
  PLACED: 'Order Placed',
  CONFIRMED: 'Confirmed',
  PACKED: 'Packed at Dark Store',
  OUT_FOR_DELIVERY: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export const STATUS_ORDER = ['PLACED', 'CONFIRMED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'];

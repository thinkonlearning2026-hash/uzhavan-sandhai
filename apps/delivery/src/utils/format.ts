// Money in the API is stored in paise (integer). Format as rupees.
export function formatMoney(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

export function formatQty(qty: string | number): string {
  const n = typeof qty === 'string' ? parseFloat(qty) : qty;
  return Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

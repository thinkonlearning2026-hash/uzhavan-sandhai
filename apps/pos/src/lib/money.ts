// All money from the API is in paise (integer). Display helpers only —
// the server is the source of truth for every total.

export function paiseToRupees(paise: number): number {
  return paise / 100;
}

export function formatMoney(paise: number): string {
  const rupees = paiseToRupees(paise);
  return rupees.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatQty(qty: string | number): string {
  const n = typeof qty === 'string' ? parseFloat(qty) : qty;
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
}

// Prices in the API are integers in paise. Format as rupees.
export function formatPaise(paise: number): string {
  const rupees = paise / 100;
  return `₹${rupees % 1 === 0 ? rupees.toFixed(0) : rupees.toFixed(2)}`;
}

export function formatQty(unitQty: string, unit: string): string {
  const n = Number(unitQty);
  switch (unit) {
    case 'KG':
      return n < 1 ? `${Math.round(n * 1000)} g` : `${n} kg`;
    case 'GRAM':
      return `${n} g`;
    case 'LITRE':
      return n < 1 ? `${Math.round(n * 1000)} ml` : `${n} L`;
    case 'PIECE':
      return `${n} pc${n > 1 ? 's' : ''}`;
    case 'BUNCH':
      return `${n} bunch${n > 1 ? 'es' : ''}`;
    case 'PACK':
      return `${n} pack${n > 1 ? 's' : ''}`;
    default:
      return `${n}`;
  }
}

export function discountPercent(mrp: number, price: number): number | null {
  if (mrp <= price) return null;
  return Math.round(((mrp - price) / mrp) * 100);
}

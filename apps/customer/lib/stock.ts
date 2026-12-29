import { Product } from './types';

// Whether the shop has none left of a pack size. Assumes there is stock
// when the product was loaded without a store.
export function isOutOfStock(product: Product, unitQty: string, isWeighed: boolean): boolean {
  const inv = product.inventory?.[0];
  if (!inv) return false;
  const free = Number(inv.stock) - Number(inv.reserved);
  // Weighed items sell from 50 g up; packs need one whole pack.
  return free < (isWeighed ? 0.05 : Number(unitQty));
}

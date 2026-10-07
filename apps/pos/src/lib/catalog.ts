import { api } from './api';
import type { Product, SearchableItem } from './types';

// Flattens products -> (product, variant) pairs, one per active variant,
// for the billing search box. Matches by variant barcode/sku or product
// name (the API's GET /catalog/products?q= already filters by name; we
// additionally prefer an exact barcode/sku hit client-side since there's no
// dedicated barcode-lookup endpoint).
export async function searchCatalog(query: string, storeId: string): Promise<SearchableItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const products = await api.get<Product[]>(
    `/catalog/products?q=${encodeURIComponent(trimmed)}&storeId=${encodeURIComponent(storeId)}`,
  );

  const items: SearchableItem[] = [];
  for (const product of products) {
    for (const variant of product.variants) {
      if (!variant.isActive) continue;
      items.push({ product, variant });
    }
  }

  // Exact barcode/sku matches (common for a real scanner) should win and
  // come first, ahead of plain name substring matches.
  items.sort((a, b) => {
    const aExact = a.variant.barcode === trimmed || a.variant.sku === trimmed ? 0 : 1;
    const bExact = b.variant.barcode === trimmed || b.variant.sku === trimmed ? 0 : 1;
    if (aExact !== bExact) return aExact - bExact;
    return a.product.name.localeCompare(b.product.name) || a.variant.label.localeCompare(b.variant.label);
  });

  return items;
}

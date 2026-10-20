import { api } from './api';
import type { Product, ProductVariant, SearchableItem } from './types';

// Picks the variant to anchor a weighed product's per-kg rate on — prefer
// an exact "1kg" variant since that's what Daily Prices treats as the
// reference size (typing its price there is what fills in every other
// pack size); fall back to whichever active weighed variant sorts first if
// a product somehow has none (shouldn't normally happen).
function pickAnchorVariant(variants: ProductVariant[]): ProductVariant {
  const kgOne = variants.find((v) => v.unit === 'KG' && Number(v.unitQty) === 1);
  return kgOne ?? variants[0];
}

// Flattens products into search results for the billing box. Weighed
// products (vegetables/fruits — sold by however much the customer wants,
// not a fixed pack) collapse to ONE result per product, priced per kg,
// since picking "the 500g one" vs "the 1kg one" from a list doesn't make
// sense when the cashier is about to type the actual weight anyway.
// Non-weighed products (packaged goods — milk, atta: fixed sizes that
// can't be changed) still list one result per pack size, same as before.
export async function searchCatalog(query: string, storeId: string): Promise<SearchableItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const products = await api.get<Product[]>(
    `/catalog/products?q=${encodeURIComponent(trimmed)}&storeId=${encodeURIComponent(storeId)}`,
  );

  const items: SearchableItem[] = [];
  for (const product of products) {
    const activeVariants = product.variants.filter((v) => v.isActive);
    const weighed = activeVariants.filter((v) => v.isWeighed);
    const packaged = activeVariants.filter((v) => !v.isWeighed);

    if (weighed.length > 0) {
      items.push({ product, variant: pickAnchorVariant(weighed) });
    }
    for (const variant of packaged) {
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

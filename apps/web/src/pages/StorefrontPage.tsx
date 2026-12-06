import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { api } from '../lib/api';
import { ActiveCoupon, Category, HomeTile, Product } from '../lib/types';
import { ProductCard } from '../components/ProductCard';
import { PromoTile } from '../components/PromoTile';
import { HeroCarousel } from '../components/HeroCarousel';
import { formatPaise } from '../lib/format';

// Admin-managed promo tiles sit at these slots of the 2-wide Fast selling
// grid (first cell, then the second cell of row 2).
const TILE_SLOTS = [0, 3];
const FAST_SELLING_COUNT = 6;
const PER_SECTION = 4;

function describeOffer(c: ActiveCoupon): { title: string; sub: string } {
  const off = c.percentOff
    ? `${c.percentOff}% off${c.maxDiscount ? ` (up to ${formatPaise(c.maxDiscount)})` : ''}`
    : `${formatPaise(c.flatOff ?? 0)} off`;
  return { title: off, sub: c.minOrder > 0 ? `On orders above ${formatPaise(c.minOrder)}` : 'On any order' };
}

export function StorefrontPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [fastSelling, setFastSelling] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [tiles, setTiles] = useState<HomeTile[]>([]);
  const [coupon, setCoupon] = useState<ActiveCoupon | null>(null);

  useEffect(() => {
    api.get<Category[]>('/catalog/categories', false).then(setCategories);
    Promise.all([
      api.get<Product[]>('/catalog/products', false),
      api.get<Product[]>(`/catalog/fast-selling?limit=${FAST_SELLING_COUNT}`, false).catch(() => []),
    ])
      .then(([all, fast]) => {
        setProducts(all);
        setFastSelling(fast);
      })
      .finally(() => setLoading(false));
    api
      .get<HomeTile[]>('/banners/active?placement=TILE', false)
      .then(setTiles)
      .catch(() => setTiles([]));
    api
      .get<ActiveCoupon[]>('/coupons/active', false)
      .then((cs) => setCoupon(cs[0] ?? null))
      .catch(() => setCoupon(null));
  }, []);

  // No ?category= means the Home view (Fast selling + every aisle).
  const activeSlug = params.get('category') || '';
  const activeCategory = categories.find((c) => c.slug === activeSlug) ?? null;

  function selectCategory(slug: string | null) {
    const next = new URLSearchParams(params);
    if (slug) next.set('category', slug);
    else next.delete('category');
    setParams(next, { replace: true });
  }

  const sellable = (list: Product[]) => list.filter((p) => p.variants.some((v) => v.isActive));

  // Fast selling shelf: products with the admin promo tiles woven in.
  const fastCells = useMemo(() => {
    const items = sellable(fastSelling);
    const out: ({ kind: 'tile'; tile: HomeTile } | { kind: 'product'; product: Product })[] = [];
    let ti = 0;
    let pi = 0;
    while (pi < items.length || ti < tiles.length) {
      if (ti < tiles.length && TILE_SLOTS.includes(out.length)) {
        out.push({ kind: 'tile', tile: tiles[ti++] });
      } else if (pi < items.length) {
        out.push({ kind: 'product', product: items[pi++] });
      } else {
        out.push({ kind: 'tile', tile: tiles[ti++] });
      }
    }
    return out;
  }, [fastSelling, tiles]);

  const byCategory = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of sellable(products)) {
      const list = map.get(p.categoryId) ?? [];
      list.push(p);
      map.set(p.categoryId, list);
    }
    return map;
  }, [products]);

  const offer = coupon ? describeOffer(coupon) : null;

  return (
    <div className="min-h-screen bg-offwhite pb-24 lg:pb-10">
      <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-4 flex flex-col gap-4">
        {!activeCategory && (
          <>
            {/* Admin-managed marketing banner, if one is configured — hidden
                otherwise so it never leaves a gap in the layout. */}
            <HeroCarousel fallback={null} />

            {/* Offer strip: whichever coupon is live right now (managed in Admin → Coupons) */}
            {coupon && offer && (
              <button
                onClick={() => navigate('/cart')}
                className="rounded-lg bg-white border border-gray-200 px-3 py-2 flex items-center justify-between gap-2 text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-1 rounded-md bg-leaf-container text-leaf-on-container text-xs font-bold tracking-wide">
                    {coupon.code}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-gray-900 truncate">{offer.title}</span>
                    <span className="text-xs text-gray-500 truncate">{offer.sub}</span>
                  </div>
                </div>
                <ChevronRight size={20} className="text-primary shrink-0" />
              </button>
            )}
          </>
        )}

        {loading ? (
          <p className="text-center text-gray-400 py-10">Loading fresh produce…</p>
        ) : activeCategory ? (
          // One aisle, full list
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg text-gray-900">{activeCategory.name}</h2>
              <button onClick={() => navigate('/')} className="text-primary text-xs font-bold shrink-0">
                All categories
              </button>
            </div>
            {(() => {
              const items = byCategory.get(activeCategory.id) ?? [];
              return items.length === 0 ? (
                <p className="text-center text-gray-400 py-10">Nothing here yet.</p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4 pb-4">
                  {items.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              );
            })()}
          </section>
        ) : (
          <>
            {/* Fast selling */}
            {fastCells.length > 0 && (
              <section className="flex flex-col gap-3">
                <h2 className="font-display text-lg text-gray-900">Fast selling</h2>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4 items-stretch">
                  {fastCells.map((c) =>
                    c.kind === 'tile' ? (
                      <PromoTile key={c.tile.id} tile={c.tile} categories={categories} />
                    ) : (
                      <ProductCard key={c.product.id} product={c.product} />
                    ),
                  )}
                </div>
              </section>
            )}

            {/* One shelf per aisle (Dairy, Daily use, …) */}
            {categories.map((c) => {
              const items = byCategory.get(c.id) ?? [];
              if (items.length === 0) return null;
              return (
                <section key={c.id} className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-lg text-gray-900">{c.name}</h2>
                    <button
                      onClick={() => selectCategory(c.slug)}
                      className="text-primary text-xs font-bold shrink-0"
                    >
                      View all {items.length} →
                    </button>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
                    {items.slice(0, PER_SECTION).map((p) => (
                      <ProductCard key={p.id} product={p} />
                    ))}
                  </div>
                </section>
              );
            })}
          </>
        )}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Search, Heart, ShoppingBag, LayoutGrid, Tag } from 'lucide-react';
import { api, SERVER_ORIGIN } from '../lib/api';
import { Category, Product } from '../lib/types';
import { ProductCard } from '../components/ProductCard';
import { HeroCarousel } from '../components/HeroCarousel';
import { categoryIcon } from '../lib/categoryIcons';
import { discountPercent } from '../lib/format';
import { useCart } from '../context/CartContext';

type Filter = 'all' | 'offers';

export function StorefrontPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { count } = useCart();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');

  useEffect(() => {
    api.get<Category[]>('/catalog/categories', false).then(setCategories);
  }, []);

  const activeSlug = params.get('category') || categories[0]?.slug || '';
  const activeCategory = categories.find((c) => c.slug === activeSlug) ?? categories[0];

  useEffect(() => {
    if (!activeCategory) return;
    setLoading(true);
    api
      .get<Product[]>(`/catalog/products?categoryId=${activeCategory.id}`, false)
      .then(setProducts)
      .finally(() => setLoading(false));
  }, [activeCategory?.id]);

  function selectCategory(slug: string) {
    setFilter('all');
    const next = new URLSearchParams(params);
    next.set('category', slug);
    setParams(next, { replace: true });
  }

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    if (search.trim()) navigate(`/search?q=${encodeURIComponent(search.trim())}`);
  }

  const visible = useMemo(() => {
    if (filter === 'all') return products;
    return products.filter((p) => p.variants.some((v) => discountPercent(v.mrp, v.price) !== null));
  }, [products, filter]);

  const ActiveIcon = activeCategory ? categoryIcon(activeCategory.slug) : null;

  return (
    <div className="min-h-screen bg-offwhite pb-24 lg:pb-10">
      {/* Top folder-style category tabs + search/wishlist/bag row */}
      <div className="sticky top-0 z-30">
        <div className="bg-primary-container pt-3 px-2">
          <div className="max-w-7xl mx-auto flex gap-1 items-end overflow-x-auto no-scrollbar">
            {categories.map((c) => {
              const Icon = categoryIcon(c.slug);
              const active = c.slug === activeSlug;
              return (
                <button
                  key={c.id}
                  onClick={() => selectCategory(c.slug)}
                  className={`shrink-0 flex items-center justify-center gap-1.5 rounded-t-lg text-xs font-bold transition-colors ${
                    active
                      ? 'bg-offwhite text-primary py-3 px-4'
                      : 'bg-primary text-white py-2.5 px-4 border-t border-x border-white/10'
                  }`}
                >
                  <Icon size={15} strokeWidth={2} />
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-offwhite border-b border-gray-100">
          <form
            onSubmit={submitSearch}
            className="max-w-7xl mx-auto flex items-center gap-2.5 px-4 lg:px-8 py-3"
          >
            <div className="flex-1 flex items-center bg-white rounded-md border border-gray-200 px-3.5 py-2.5 gap-2 focus-within:ring-2 focus-within:ring-primary/30">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search for ${activeCategory?.name ?? 'groceries'}...`}
                className="flex-1 bg-transparent outline-none text-sm"
              />
              <button type="submit" aria-label="Search">
                <Search size={18} className="text-gray-500" />
              </button>
            </div>
            <button
              type="button"
              aria-label="Wishlist"
              className="w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-700 shrink-0"
            >
              <Heart size={18} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/cart')}
              aria-label="Cart"
              className="relative w-10 h-10 rounded-full bg-white border border-gray-200 flex items-center justify-center text-gray-700 shrink-0"
            >
              <ShoppingBag size={18} />
              {count > 0 && (
                <span className="absolute -top-1 -right-1 bg-primary text-white text-[10px] font-bold w-[18px] h-[18px] rounded-full flex items-center justify-center">
                  {count}
                </span>
              )}
            </button>
          </form>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 lg:px-8 pt-4 flex flex-col gap-4">
        {/* Admin-managed marketing banner, if one is configured — hidden
            otherwise so it never leaves a gap in the layout. */}
        <HeroCarousel fallback={null} />

        {/* Category spotlight */}
        {activeCategory && (
          <section className="rounded-xl bg-white shadow-card p-4 flex items-center justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="w-fit px-2.5 py-1 rounded-full bg-leaf-container text-leaf-on-container text-[11px] font-bold">
                Today's harvest
              </span>
              <h1 className="font-display text-xl text-gray-900">{activeCategory.name}</h1>
              <p className="text-xs text-gray-500">Sourced fresh from farms around Dindigul.</p>
            </div>
            <div className="w-20 h-20 rounded-lg bg-primary-light shrink-0 overflow-hidden flex items-center justify-center">
              {activeCategory.imageUrl ? (
                <img
                  src={
                    /^https?:\/\//.test(activeCategory.imageUrl)
                      ? activeCategory.imageUrl
                      : `${SERVER_ORIGIN}${activeCategory.imageUrl}`
                  }
                  alt=""
                  className="w-full h-full object-cover"
                />
              ) : (
                ActiveIcon && <ActiveIcon size={30} className="text-primary" />
              )}
            </div>
          </section>
        )}

        {/* Filter chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setFilter('all')}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold ${
              filter === 'all' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600'
            }`}
          >
            All picks
          </button>
          <button
            onClick={() => setFilter('offers')}
            className={`shrink-0 flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold ${
              filter === 'offers' ? 'bg-primary text-white' : 'bg-gray-100 text-gray-600'
            }`}
          >
            <Tag size={12} /> On offer
          </button>
        </div>

        {/* Section header */}
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg text-gray-900">Popular in this aisle</h2>
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-1 text-primary text-sm font-bold shrink-0"
          >
            All Categories <LayoutGrid size={15} />
          </button>
        </div>

        {loading ? (
          <p className="text-center text-gray-400 py-10">Loading fresh produce…</p>
        ) : visible.length === 0 ? (
          <p className="text-center text-gray-400 py-10">
            {filter === 'offers' ? 'No offers in this aisle right now.' : 'Nothing here yet.'}
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4 pb-4">
            {visible.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Tag } from 'lucide-react';
import { api } from '../lib/api';
import { Category, Product } from '../lib/types';
import { ProductCard } from '../components/ProductCard';
import { HeroCarousel } from '../components/HeroCarousel';
import { discountPercent } from '../lib/format';

type Filter = 'all' | 'offers';

export function StorefrontPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');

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

  const visible = useMemo(() => {
    if (filter === 'all') return products;
    return products.filter((p) =>
      p.variants.some((v) => discountPercent(v.mrp, v.price) !== null),
    );
  }, [products, filter]);

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-4 pb-24 lg:pb-10">
      <HeroCarousel
        fallback={
          <section className="rounded-2xl bg-gradient-to-r from-primary to-primary-dark p-6 lg:p-8 text-white shadow-soft relative overflow-hidden mb-6">
            <div className="absolute -right-8 -bottom-8 w-44 h-44 rounded-full bg-white/10 blur-xl" />
            <div className="relative z-10 max-w-md">
              <span className="inline-block px-2 py-0.5 rounded-full bg-leaf-container text-leaf-on-container text-[11px] font-extrabold uppercase tracking-wide mb-2">
                Farm fresh harvest
              </span>
              <h2 className="font-display text-2xl lg:text-3xl leading-tight">
                Fresh vegetables & fruits, delivered in 10 minutes
              </h2>
              <p className="text-white/80 text-sm mt-2">
                Sourced daily from local farms around Dindigul — quality guaranteed.
              </p>
            </div>
          </section>
        }
      />

      {/* Folder-style category tabs */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-4 -mx-4 px-4 lg:mx-0 lg:px-0">
        {categories.map((c) => {
          const active = c.slug === activeSlug;
          return (
            <button
              key={c.id}
              onClick={() => selectCategory(c.slug)}
              className={`shrink-0 px-4 py-2.5 rounded-t-lg text-sm font-semibold transition-colors ${
                active
                  ? 'bg-white text-primary shadow-card'
                  : 'bg-transparent text-gray-500 hover:text-gray-700'
              }`}
            >
              {c.name}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-2 mb-5">
        <button
          onClick={() => setFilter('all')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold border ${
            filter === 'all'
              ? 'bg-primary-dark text-white border-primary-dark'
              : 'bg-white text-gray-600 border-gray-200'
          }`}
        >
          All picks
        </button>
        <button
          onClick={() => setFilter('offers')}
          className={`px-3.5 py-1.5 rounded-full text-xs font-bold border flex items-center gap-1 ${
            filter === 'offers'
              ? 'bg-primary-dark text-white border-primary-dark'
              : 'bg-white text-gray-600 border-gray-200'
          }`}
        >
          <Tag size={12} /> On offer
        </button>
        <button
          onClick={() => navigate('/')}
          className="ml-auto text-xs font-bold text-accent-dark hover:underline shrink-0"
        >
          Switch aisle
        </button>
      </div>

      <h2 className="font-display text-lg text-gray-900 mb-3">
        Popular in {activeCategory?.name ?? 'this aisle'}
      </h2>

      {loading ? (
        <p className="text-center text-gray-400 py-10">Loading fresh produce…</p>
      ) : visible.length === 0 ? (
        <p className="text-center text-gray-400 py-10">
          {filter === 'offers' ? 'No offers in this aisle right now.' : 'Nothing here yet.'}
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
          {visible.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}

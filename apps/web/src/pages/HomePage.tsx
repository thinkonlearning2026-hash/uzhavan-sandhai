import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { api } from '../lib/api';
import { Category, Product } from '../lib/types';
import { ProductCard } from '../components/ProductCard';
import { AddressModal } from '../components/AddressModal';
import { HeroCarousel } from '../components/HeroCarousel';
import { useAuth } from '../context/AuthContext';
import { useAddresses } from '../context/AddressContext';
import { categoryIcon } from '../lib/categoryIcons';

export function HomePage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const { isLoggedIn } = useAuth();
  const { addresses, loading: addressesLoading } = useAddresses();

  useEffect(() => {
    Promise.all([
      api.get<Category[]>('/catalog/categories', false),
      api.get<Product[]>('/catalog/products', false),
    ])
      .then(([cats, prods]) => {
        setCategories(cats);
        setProducts(prods);
      })
      .finally(() => setLoading(false));
  }, []);

  const byCategory = useMemo(() => {
    const map = new Map<string, Product[]>();
    for (const p of products) {
      const list = map.get(p.categoryId) ?? [];
      list.push(p);
      map.set(p.categoryId, list);
    }
    return map;
  }, [products]);

  const showAddressPrompt = isLoggedIn && !addressesLoading && addresses.length === 0;

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-4 pb-24 lg:pb-10">
      {showAddressPrompt && (
        <div className="mb-4 bg-accent-light border border-accent/30 rounded-xl p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MapPin size={18} className="text-accent shrink-0" />
            <p className="text-sm font-semibold text-gray-800">
              Add a delivery address to see what's available near you.
            </p>
          </div>
          <button
            onClick={() => setShowAddressModal(true)}
            className="text-xs font-extrabold text-accent bg-white px-3 py-1.5 rounded-full border border-accent whitespace-nowrap"
          >
            Add address
          </button>
        </div>
      )}

      {/* Hero banner — admin-managed slides, falling back to this static
          one until at least one real slide is set up in Admin */}
      <HeroCarousel
        fallback={
          <section className="rounded-2xl bg-gradient-to-r from-primary to-primary-dark p-6 lg:p-8 text-white shadow-soft relative overflow-hidden mb-6">
            <div className="absolute -right-8 -bottom-8 w-44 h-44 rounded-full bg-white/10 blur-xl" />
            <div className="relative z-10 max-w-md">
              <span className="inline-block px-2 py-0.5 rounded-full bg-accent text-white text-[11px] font-extrabold uppercase tracking-wide mb-2">
                Farm fresh harvest
              </span>
              <h2 className="font-display font-extrabold text-2xl lg:text-3xl leading-tight">
                Fresh vegetables & fruits, delivered in 10 minutes
              </h2>
              <p className="text-white/80 text-sm mt-2">
                Sourced daily from local farms around Dindigul — quality guaranteed.
              </p>
            </div>
          </section>
        }
      />

      {/* Categories */}
      <section className="mb-7">
        <div className="flex justify-between items-center mb-3">
          <h2 className="font-display font-bold text-lg text-gray-900">Explore Categories</h2>
        </div>
        <div className="flex gap-4 lg:gap-6 overflow-x-auto no-scrollbar">
          {categories.map((c) => {
            const Icon = categoryIcon(c.slug);
            return (
              <Link
                key={c.id}
                to={`/search?categoryId=${c.id}&name=${encodeURIComponent(c.name)}`}
                className="flex flex-col items-center gap-1.5 shrink-0 w-20 group"
              >
                <div className="w-16 h-16 rounded-full bg-primary-light flex items-center justify-center text-primary shadow-sm group-hover:scale-105 transition-transform">
                  <Icon size={26} strokeWidth={1.75} />
                </div>
                <span className="text-xs font-semibold text-gray-700 text-center leading-tight">
                  {c.name}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {loading ? (
        <p className="text-center text-gray-400 py-10">Loading fresh produce…</p>
      ) : (
        categories.map((c) => {
          const items = byCategory.get(c.id) ?? [];
          if (items.length === 0) return null;
          const Icon = categoryIcon(c.slug);
          return (
            <section key={c.id} className="mb-8">
              <div className="flex justify-between items-center mb-3">
                <h2 className="font-display font-bold text-lg text-gray-900 flex items-center gap-2">
                  <Icon size={19} className="text-primary" strokeWidth={2} /> {c.name}
                </h2>
                <Link
                  to={`/search?categoryId=${c.id}&name=${encodeURIComponent(c.name)}`}
                  className="text-primary text-sm font-bold hover:underline"
                >
                  View All →
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
                {items.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            </section>
          );
        })
      )}

      <AddressModal open={showAddressModal} onClose={() => setShowAddressModal(false)} />
    </div>
  );
}

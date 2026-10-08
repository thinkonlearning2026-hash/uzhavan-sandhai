import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { api } from '../lib/api';
import { Product } from '../lib/types';
import { ProductCard } from '../components/ProductCard';

export function BrowsePage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const categoryId = params.get('categoryId') ?? '';
  const name = params.get('name') ?? '';

  const [input, setInput] = useState(q);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setInput(q);
  }, [q]);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (categoryId) qs.set('categoryId', categoryId);
    api
      .get<Product[]>(`/catalog/products?${qs.toString()}`, false)
      .then(setProducts)
      .finally(() => setLoading(false));
  }, [q, categoryId]);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams(params);
    if (input.trim()) next.set('q', input.trim());
    else next.delete('q');
    setParams(next);
  }

  const title = name || (q ? `Results for "${q}"` : 'All products');

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 pb-24 lg:pb-10">
      <form onSubmit={handleSearch} className="mb-5 sm:hidden">
        <div className="flex items-center w-full h-11 px-4 rounded-full bg-white border border-gray-200 focus-within:border-primary shadow-sm">
          <Search size={16} className="text-gray-400 mr-2 shrink-0" />
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Search products..."
            className="flex-1 bg-transparent outline-none text-sm"
          />
        </div>
      </form>

      <h1 className="font-display font-bold text-xl text-gray-900 mb-4">{title}</h1>

      {loading ? (
        <p className="text-center text-gray-400 py-10">Loading…</p>
      ) : products.length === 0 ? (
        <p className="text-center text-gray-400 py-10">No products found.</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}

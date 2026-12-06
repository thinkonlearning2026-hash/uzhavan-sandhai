import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useWishlist } from '../context/WishlistContext';
import { ProductCard } from '../components/ProductCard';

export function WishlistPage() {
  const { items, loading } = useWishlist();

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-8 py-6 pb-32 lg:pb-10">
      <h1 className="font-display text-2xl text-gray-900 mb-1">Wishlist</h1>
      <p className="text-sm text-gray-500 mb-5">Products you've hearted, saved for next time.</p>

      {loading ? (
        <p className="text-center text-gray-400 py-16">Loading…</p>
      ) : items.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-primary-light flex items-center justify-center text-primary">
            <Heart size={28} strokeWidth={1.75} />
          </div>
          <p className="font-bold text-gray-900 mb-1">Nothing saved yet</p>
          <p className="text-sm text-gray-500 mb-5">Tap the heart on any product to save it here.</p>
          <Link to="/shop" className="inline-block px-6 py-3 rounded-full bg-primary text-white font-bold">
            Browse the store
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 lg:gap-4">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}

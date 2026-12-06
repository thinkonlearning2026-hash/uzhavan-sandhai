import { MouseEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { Product } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';

// Heart toggle for a product. Sits on top of cards that are themselves
// links, so it swallows the click. Guests are sent to log in first.
export function HeartButton({
  product,
  size = 16,
  className = '',
}: {
  product: Product;
  size?: number;
  className?: string;
}) {
  const { isLoggedIn } = useAuth();
  const { has, toggle } = useWishlist();
  const navigate = useNavigate();
  const location = useLocation();
  const active = has(product.id);

  function onClick(e: MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoggedIn) {
      navigate('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    toggle(product);
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={active ? 'Remove from wishlist' : 'Add to wishlist'}
      aria-pressed={active}
      className={`flex items-center justify-center rounded-full bg-white/90 dark:bg-black/40 shadow-sm transition-transform active:scale-90 ${className}`}
    >
      <Heart
        size={size}
        strokeWidth={2}
        className={active ? 'fill-red-500 text-red-500' : 'text-gray-500'}
      />
    </button>
  );
}

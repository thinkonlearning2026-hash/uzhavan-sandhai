import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Footer() {
  const { isLoggedIn } = useAuth();
  const link = 'text-sm text-gray-500 hover:text-primary transition-colors';
  return (
    <footer className="mt-12 border-t border-gray-200 bg-white pb-28 lg:pb-0">
      <div className="max-w-7xl mx-auto px-4 lg:px-8 py-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-3">
          <Link to="/shop" className="flex items-center gap-2.5">
            <img src="/favicon.png" alt="" className="w-9 h-9 rounded-xl" />
            <span className="font-display font-extrabold text-lg text-gray-900">Ulavan Santhai</span>
          </Link>
          <p className="text-sm text-gray-500 max-w-xs">
            Fresh vegetables, fruits and daily essentials, sourced from farms around Dindigul and delivered
            to your door.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-gray-900">Shop</h3>
          <Link to="/shop" className={link}>All products</Link>
          <Link to="/wishlist" className={link}>Wishlist</Link>
          <Link to="/cart" className={link}>Cart</Link>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-gray-900">Account</h3>
          <Link to={isLoggedIn ? '/profile' : '/login'} className={link}>
            {isLoggedIn ? 'My profile' : 'Log in'}
          </Link>
          <Link to="/orders" className={link}>My orders</Link>
        </div>
        <div className="flex flex-col gap-2">
          <h3 className="text-xs font-extrabold uppercase tracking-wide text-gray-900">Get in touch</h3>
          <span className={`${link} flex items-center gap-2`}><MapPin size={14} /> Dindigul, Tamil Nadu</span>
        </div>
      </div>
      <div className="border-t border-gray-100 py-4 text-center text-xs text-gray-400">
        © {new Date().getFullYear()} Ulavan Santhai. All rights reserved.
      </div>
    </footer>
  );
}

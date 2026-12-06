import { FormEvent, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  Heart,
  Home,
  LayoutGrid,
  MapPin,
  Receipt,
  Search,
  ShoppingBag,
  ShoppingCart,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';
import { ThemeToggle } from './ThemeToggle';
import { formatPaise } from '../lib/format';
import { useCart } from '../context/CartContext';
import { useAddresses } from '../context/AddressContext';
import { AddressModal } from './AddressModal';
import { CategoryNav } from './CategoryNav';

export function Header() {
  const { isLoggedIn, user } = useAuth();
  const { count } = useCart();
  const { items: wishItems } = useWishlist();
  const wishCount = wishItems.length;
  const { selectedAddress, addresses } = useAddresses();
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState('');
  const [showAddressModal, setShowAddressModal] = useState(false);

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (q.trim()) navigate(`/search?q=${encodeURIComponent(q.trim())}`);
  }

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/shop', label: 'Shop' },
    { to: '/orders', label: 'Orders' },
  ];

  return (
    <>
      <header className="relative lg:sticky top-0 z-40 bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Brand */}
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <img src="/favicon.png" alt="" className="w-9 h-9 rounded-xl shadow-sm" />
              <div className="leading-none">
                <h1 className="font-display font-extrabold text-xl text-gray-900 tracking-tight">
                  Ulavan Santhai
                </h1>
              </div>
            </Link>

            {/* Desktop nav */}
            <nav className="hidden lg:flex items-center gap-6 ml-4">
              {navLinks.map((l) => (
                <Link
                  key={l.to}
                  to={l.to}
                  className={`text-sm font-semibold transition-colors ${
                    location.pathname === l.to
                      ? 'text-primary'
                      : 'text-gray-600 hover:text-primary'
                  }`}
                >
                  {l.label}
                </Link>
              ))}
            </nav>

            {/* Search - desktop/tablet */}
            <form onSubmit={handleSearch} className="hidden sm:flex flex-1 max-w-md">
              <div className="flex items-center w-full h-11 px-4 rounded-full bg-offwhite border border-gray-200 focus-within:border-primary transition-colors">
                <Search size={16} className="text-gray-400 mr-2 shrink-0" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder='Search "tomato", "spinach", "apple"...'
                  className="flex-1 bg-transparent outline-none text-sm placeholder:text-gray-400"
                />
              </div>
            </form>

            {/* Right actions */}
            <div className="flex items-center gap-2 shrink-0">
              <ThemeToggle className="text-gray-600 hover:bg-offwhite hover:text-primary" />
              <Link
                to="/wishlist"
                className="relative w-10 h-10 rounded-full flex items-center justify-center text-gray-600 hover:bg-offwhite hover:text-primary transition-colors"
                aria-label="Wishlist"
              >
                <Heart size={20} />
                {wishCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-primary text-white text-[10px] font-bold min-w-[18px] h-[18px] rounded-full flex items-center justify-center">
                    {wishCount}
                  </span>
                )}
              </Link>
              <Link
                to="/cart"
                className="relative w-10 h-10 rounded-full flex items-center justify-center text-gray-600 hover:bg-offwhite hover:text-primary transition-colors"
                aria-label="Cart"
              >
                <ShoppingCart size={20} />
                {count > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-accent text-white text-[10px] font-bold w-4.5 min-w-[18px] h-[18px] rounded-full flex items-center justify-center">
                    {count}
                  </span>
                )}
              </Link>
              <Link
                to={isLoggedIn ? '/profile' : '/login'}
                className="w-10 h-10 rounded-full bg-offwhite flex items-center justify-center text-primary font-semibold text-sm hover:ring-2 hover:ring-primary/20 transition-all"
                aria-label="Profile"
              >
                {isLoggedIn && user?.name ? user.name.charAt(0).toUpperCase() : <User size={18} />}
              </Link>
            </div>
          </div>

          {/* Address strip + mobile search */}
          <div className="pb-2.5 -mt-1 flex flex-col gap-2">
            <button
              onClick={() => setShowAddressModal(true)}
              className="flex items-center gap-1 text-sm font-semibold text-gray-700 hover:text-primary transition-colors w-fit"
            >
              <MapPin size={15} className="text-primary shrink-0" />
              <span className="truncate max-w-[260px]">
                {isLoggedIn
                  ? selectedAddress
                    ? `${selectedAddress.label ? selectedAddress.label + ': ' : ''}${selectedAddress.line1}, ${selectedAddress.city}`
                    : addresses.length === 0
                      ? 'Add a delivery address'
                      : 'Select delivery address'
                  : 'Login to set delivery address'}
              </span>
              <ChevronDown size={14} className="text-gray-400" />
            </button>
            <form onSubmit={handleSearch} className="flex sm:hidden">
              <div className="flex items-center w-full h-11 px-4 rounded-full bg-offwhite border border-gray-200 focus-within:border-primary transition-colors">
                <Search size={16} className="text-gray-400 mr-2 shrink-0" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder='Search "tomato", "spinach"...'
                  className="flex-1 bg-transparent outline-none text-sm placeholder:text-gray-400"
                />
              </div>
            </form>
            <CategoryNav />
          </div>
        </div>
      </header>

      <AddressModal
        open={showAddressModal}
        onClose={() => setShowAddressModal(false)}
        onSaved={() => setShowAddressModal(false)}
      />
    </>
  );
}

export function BottomTabBar() {
  const location = useLocation();
  const { count, subtotal } = useCart();
  const { isLoggedIn } = useAuth();

  const tabs = [
    { to: '/', label: 'Home', Icon: Home },
    { to: '/shop', label: 'Shop', Icon: LayoutGrid },
    { to: '/orders', label: 'Orders', Icon: Receipt },
    { to: isLoggedIn ? '/profile' : '/login', label: 'Account', Icon: User },
  ];
  const onCart = location.pathname === '/cart';

  // Floating dark dock: the tab pill, with the cart as its own green
  // button beside it showing the running total.
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-3 left-3 right-3 z-40 lg:hidden pb-[env(safe-area-inset-bottom)] flex items-center gap-2"
    >
      <div className="flex-1 rounded-full bg-[#2d322d] text-[#eef2eb] px-4 py-2 flex items-center justify-around shadow-[0_8px_24px_rgba(24,29,24,0.28)] border border-white/5">
        {tabs.map((t) => {
          const active = location.pathname === t.to;
          return (
            <Link
              key={t.label}
              to={t.to}
              aria-current={active ? 'page' : undefined}
              className={`flex flex-col items-center gap-0.5 px-2 transition-colors ${
                active ? 'text-[#8ad89c]' : 'text-[#eef2eb]/70'
              }`}
            >
              <t.Icon size={20} strokeWidth={active ? 2.5 : 2} />
              <span className="text-[10px] font-semibold">{t.label}</span>
            </Link>
          );
        })}
      </div>
      <Link
        to="/cart"
        aria-label="Cart"
        className={`rounded-full px-4 h-[52px] flex items-center gap-1.5 shadow-[0_8px_24px_rgba(24,29,24,0.28)] text-white text-sm font-bold tabular-nums transition-colors ${
          onCart ? 'bg-primary-container' : 'bg-primary'
        }`}
      >
        <ShoppingBag size={18} />
        {count > 0 ? formatPaise(subtotal) : 'Cart'}
      </Link>
    </nav>
  );
}

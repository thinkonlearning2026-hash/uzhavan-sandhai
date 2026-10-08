import { FormEvent, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  Home,
  LayoutGrid,
  MapPin,
  Receipt,
  Search,
  ShoppingBasket,
  ShoppingCart,
  User,
  Zap,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useAddresses } from '../context/AddressContext';
import { AddressModal } from './AddressModal';

export function Header() {
  const { isLoggedIn, user } = useAuth();
  const { count } = useCart();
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
    { to: '/categories', label: 'Categories' },
    { to: '/orders', label: 'Orders' },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-4">
            {/* Brand */}
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <div className="w-9 h-9 rounded-xl bg-primary text-white flex items-center justify-center shadow-sm">
                <ShoppingBasket size={20} strokeWidth={2.25} />
              </div>
              <div className="leading-none">
                <h1 className="font-display font-extrabold text-xl text-gray-900 tracking-tight">
                  Fresh Basket
                </h1>
                <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-full bg-accent-light text-accent mt-0.5">
                  <Zap size={10} strokeWidth={3} />
                  10 mins
                </span>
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
  const { count } = useCart();
  const { isLoggedIn } = useAuth();

  const tabs = [
    { to: '/', label: 'Home', Icon: Home },
    { to: '/categories', label: 'Categories', Icon: LayoutGrid },
    { to: '/cart', label: 'Cart', Icon: ShoppingCart, badge: count },
    { to: '/orders', label: 'Orders', Icon: Receipt },
    { to: isLoggedIn ? '/profile' : '/login', label: 'Account', Icon: User },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 lg:hidden bg-white border-t border-gray-100 shadow-[0_-2px_10px_rgba(0,0,0,0.04)] flex justify-around items-center py-1.5 pb-[env(safe-area-inset-bottom)]">
      {tabs.map((t) => {
        const active = location.pathname === t.to;
        return (
          <Link
            key={t.label}
            to={t.to}
            className={`flex flex-col items-center justify-center flex-1 py-1 relative ${
              active ? 'text-primary' : 'text-gray-400'
            }`}
          >
            <t.Icon size={20} strokeWidth={active ? 2.25 : 2} />
            {!!t.badge && (
              <span className="absolute top-0 right-[30%] bg-accent text-white text-[9px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                {t.badge}
              </span>
            )}
            <span className="text-[10px] font-semibold mt-0.5">{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

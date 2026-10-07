import { FormEvent, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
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
            <Link to="/" className="flex items-center gap-2 shrink-0">
              <div className="w-9 h-9 rounded-full bg-primary-light text-primary flex items-center justify-center text-lg">
                ⚡
              </div>
              <div className="leading-none">
                <h1 className="font-display font-extrabold text-xl text-primary tracking-tight">
                  Fresh Basket
                </h1>
                <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded-full bg-accent-light text-accent mt-0.5">
                  ⚡ 10 mins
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
                <span className="text-primary mr-2">🔍</span>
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
                className="relative w-10 h-10 rounded-full flex items-center justify-center hover:bg-offwhite transition-colors"
                aria-label="Cart"
              >
                <span className="text-xl">🛒</span>
                {count > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 bg-accent text-white text-[10px] font-bold w-4.5 min-w-[18px] h-[18px] rounded-full flex items-center justify-center">
                    {count}
                  </span>
                )}
              </Link>
              <Link
                to={isLoggedIn ? '/profile' : '/login'}
                className="w-10 h-10 rounded-full bg-offwhite flex items-center justify-center text-primary hover:ring-2 hover:ring-primary/20 transition-all"
                aria-label="Profile"
              >
                {isLoggedIn ? (user?.name?.charAt(0).toUpperCase() ?? '👤') : '👤'}
              </Link>
            </div>
          </div>

          {/* Address strip + mobile search */}
          <div className="pb-2.5 -mt-1 flex flex-col gap-2">
            <button
              onClick={() => setShowAddressModal(true)}
              className="flex items-center gap-1 text-sm font-semibold text-gray-700 hover:text-primary transition-colors w-fit"
            >
              <span className="text-primary">📍</span>
              <span className="truncate max-w-[260px]">
                {isLoggedIn
                  ? selectedAddress
                    ? `${selectedAddress.label ? selectedAddress.label + ': ' : ''}${selectedAddress.line1}, ${selectedAddress.city}`
                    : addresses.length === 0
                      ? 'Add a delivery address'
                      : 'Select delivery address'
                  : 'Login to set delivery address'}
              </span>
              <span className="text-gray-400">▾</span>
            </button>
            <form onSubmit={handleSearch} className="flex sm:hidden">
              <div className="flex items-center w-full h-11 px-4 rounded-full bg-offwhite border border-gray-200 focus-within:border-primary transition-colors">
                <span className="text-primary mr-2">🔍</span>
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
    { to: '/', label: 'Home', icon: '🏠' },
    { to: '/categories', label: 'Categories', icon: '🗂️' },
    { to: '/cart', label: 'Cart', icon: '🛒', badge: count },
    { to: '/orders', label: 'Orders', icon: '🧾' },
    { to: isLoggedIn ? '/profile' : '/login', label: 'Account', icon: '👤' },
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
            <span className="text-lg leading-none">{t.icon}</span>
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

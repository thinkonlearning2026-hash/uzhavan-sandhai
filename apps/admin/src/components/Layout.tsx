import React from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Bell,
  Bike,
  Calculator,
  ChevronDown,
  Image,
  IndianRupee,
  LayoutDashboard,
  LayoutGrid,
  Package,
  Receipt,
  Settings,
  ShoppingBasket,
  Store as StoreIcon,
  Tag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { selectStore, useMainStore, useStores } from '../lib/useStore';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', Icon: LayoutDashboard, end: true },
  { to: '/sales', label: 'Sales Management', Icon: Calculator },
  { to: '/orders', label: 'Orders', Icon: Receipt },
  { to: '/products', label: 'Products', Icon: ShoppingBasket },
  { to: '/daily-prices', label: 'Daily Prices', Icon: IndianRupee },
  { to: '/categories', label: 'Categories', Icon: LayoutGrid },
  { to: '/inventory', label: 'Inventory', Icon: Package },
  { to: '/riders', label: 'Riders', Icon: Bike },
  { to: '/coupons', label: 'Coupons', Icon: Tag },
  { to: '/banners', label: 'Home Banners', Icon: Image },
  { to: '/notifications', label: 'Notifications', Icon: Bell },
  { to: '/reports', label: 'Reports', Icon: TrendingUp },
  { to: '/staff', label: 'Staff', Icon: Users },
  { to: '/stores', label: 'Stores', Icon: StoreIcon },
  { to: '/settings', label: 'Settings', Icon: Settings },
];

function StoreSwitcher() {
  const { store } = useMainStore();
  const { stores } = useStores();

  if (!store) return <span className="text-sm text-gray-400">Loading store…</span>;

  // Only one store exists — show it plainly, nothing to switch between yet.
  if (stores.length <= 1) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500">
        <span className={`h-2 w-2 rounded-full ${store.isOpen ? 'bg-brand-600' : 'bg-red-500'}`} />
        {store.name}
      </div>
    );
  }

  return (
    <div className="relative flex items-center gap-2 text-sm text-gray-700">
      <span className={`h-2 w-2 shrink-0 rounded-full ${store.isOpen ? 'bg-brand-600' : 'bg-red-500'}`} />
      <select
        value={store.id}
        onChange={(e) => selectStore(e.target.value)}
        className="appearance-none rounded-lg border border-transparent bg-transparent py-1 pl-0 pr-6 font-medium hover:border-gray-200 hover:bg-gray-50 focus:border-brand-500 focus:outline-none"
        aria-label="Switch store"
      >
        {stores.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <ChevronDown size={14} className="pointer-events-none absolute right-0 text-gray-400" />
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex h-screen bg-gray-50">
      <aside className="flex w-64 flex-shrink-0 flex-col border-r border-gray-100 bg-white">
        <div className="flex items-center gap-2.5 px-5 py-5">
          <img src="/favicon.png" alt="" className="h-9 w-9 rounded-xl shadow-sm" />
          <div>
            <div className="text-lg font-bold leading-tight text-brand-700">Ulavan Santhai</div>
            <div className="text-xs text-gray-400">Admin Dashboard</div>
          </div>
        </div>

        <nav className="mt-2 flex-1 space-y-1 overflow-y-auto px-3">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-600 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-brand-50 hover:text-brand-700'
                }`
              }
            >
              <item.Icon size={18} strokeWidth={2} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-gray-100 p-4">
          <Link to="/profile" className="mb-3 flex items-center gap-2.5 rounded-lg -mx-1.5 px-1.5 py-1 hover:bg-brand-50">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-sm font-semibold text-brand-700">
              {(user?.name || user?.phone || '?').slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-gray-800">
                {user?.name || user?.phone}
              </div>
              <div className="text-xs text-gray-400">{user?.role}</div>
            </div>
          </Link>
          <button
            onClick={logout}
            className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
          >
            Log out
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex h-16 flex-shrink-0 items-center justify-between border-b border-gray-100 bg-white px-6">
          <StoreSwitcher />
          <Link to="/profile" className="flex items-center gap-3 rounded-lg px-2 py-1 hover:bg-gray-50">
            <div className="hidden text-right sm:block">
              <div className="text-sm font-medium text-gray-800">{user?.name || 'Admin'}</div>
              <div className="text-xs text-gray-400">+91 {user?.phone}</div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-500/10 text-sm font-semibold text-accent-600">
              {(user?.name || user?.phone || '?').slice(0, 1).toUpperCase()}
            </div>
          </Link>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

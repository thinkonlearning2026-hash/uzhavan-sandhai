import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useStore } from '../lib/store';

const NAV_ITEMS = [
  { to: '/billing', label: 'Billing', key: 'F1' },
  { to: '/bills', label: 'Bills History', key: 'F2' },
  { to: '/returns', label: 'Returns', key: 'F3' },
  { to: '/shift', label: 'My Shift', key: 'F4' },
  { to: '/settings', label: 'Settings', key: 'F5' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const { store } = useStore();

  return (
    <div className="flex h-screen w-screen bg-white text-slate-900">
      <aside className="flex w-56 shrink-0 flex-col border-r-2 border-slate-200 bg-slate-50">
        <div className="flex items-center gap-2 border-b-2 border-slate-200 px-4 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded bg-brand text-white font-bold">
            FB
          </div>
          <div>
            <div className="text-sm font-bold leading-tight">Fresh Basket</div>
            <div className="text-xs leading-tight text-slate-500">POS Billing</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-2">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-between rounded px-3 py-3 text-base font-semibold ${
                  isActive ? 'bg-brand text-white' : 'text-slate-700 hover:bg-slate-200'
                }`
              }
            >
              <span>{item.label}</span>
              <span className="text-xs font-normal opacity-70">[{item.key}]</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t-2 border-slate-200 p-3">
          <div className="mb-2 truncate text-xs text-slate-500">
            Cashier: <span className="font-semibold text-slate-800">{user?.name || user?.phone}</span>
          </div>
          <div className="mb-3 truncate text-xs text-slate-500">
            Store: <span className="font-semibold text-slate-800">{store?.name ?? '—'}</span>
          </div>
          <button
            onClick={logout}
            className="w-full rounded border-2 border-slate-300 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-200"
          >
            Log out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}

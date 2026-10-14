import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api } from './api';
import { useAuth } from './auth';
import type { Store } from './types';

// Resolves the one store this cashier bills against. A BILLING/STAFF user
// already has a storeId on their account; an ADMIN (our only seeded login)
// also has one via seed data, but falls back to GET /stores (admin-only) and
// picks the first store in case an admin account has none assigned.
interface StoreContextValue {
  store: Store | null;
  loading: boolean;
  error: string | null;
}

const StoreContext = createContext<StoreContextValue>({ store: null, loading: true, error: null });

export function StoreProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [store, setStore] = useState<Store | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!user) {
      setLoading(false);
      return;
    }

    (async () => {
      setLoading(true);
      setError(null);
      try {
        if (user.storeId) {
          // We don't have a single-store GET endpoint for non-admins, but
          // GET /stores is admin-only. Admin accounts can use it; for a
          // non-admin we don't strictly need the full Store row beyond the
          // id (billing/order endpoints handle the rest server-side), so
          // build a minimal placeholder if the list call isn't permitted.
          if (user.role === 'ADMIN') {
            const stores = await api.get<Store[]>('/stores');
            const match = stores.find((s) => s.id === user.storeId) ?? stores[0] ?? null;
            if (!cancelled) setStore(match);
          } else {
            if (!cancelled) {
              setStore({
                id: user.storeId,
                name: 'Ulavan Santhai',
                code: '',
                address: '',
                gstin: null,
                fssaiNumber: null,
                phone: null,
                lat: 0,
                lng: 0,
                serviceRadiusKm: 0,
                isOpen: true,
              });
            }
          }
        } else if (user.role === 'ADMIN') {
          const stores = await api.get<Store[]>('/stores');
          if (!cancelled) setStore(stores[0] ?? null);
        } else {
          if (!cancelled) setError('Your account is not assigned to a store.');
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Failed to load store');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const value = useMemo(() => ({ store, loading, error }), [store, loading, error]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  return useContext(StoreContext);
}

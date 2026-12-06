import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { useAuth } from './auth-context';
import { Product } from './types';

interface WishlistContextValue {
  items: Product[];
  loading: boolean;
  has: (productId: string) => boolean;
  // Hearts or un-hearts a product. Updates the UI immediately and rolls
  // back if the server call fails.
  toggle: (product: Product) => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | undefined>(undefined);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    setLoading(true);
    api
      .get<Product[]>('/wishlist')
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, [user?.id]);

  const ids = useMemo(() => new Set(items.map((p) => p.id)), [items]);
  const has = useCallback((id: string) => ids.has(id), [ids]);

  const toggle = useCallback(
    async (product: Product) => {
      const was = ids.has(product.id);
      setItems((cur) => (was ? cur.filter((p) => p.id !== product.id) : [product, ...cur]));
      try {
        if (was) await api.delete(`/wishlist/${product.id}`);
        else await api.post(`/wishlist/${product.id}`, {});
      } catch {
        setItems((cur) => (was ? [product, ...cur] : cur.filter((p) => p.id !== product.id)));
      }
    },
    [ids],
  );

  return (
    <WishlistContext.Provider value={{ items, loading, has, toggle }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}

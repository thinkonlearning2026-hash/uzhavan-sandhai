import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from './api';
import { useCart } from './cart-context';

export interface Quote {
  items: { variantId: string; available: boolean; unitPrice: number; mrp: number; lineTotal: number }[];
  subtotal: number;
  discount: number;
  couponError: string | null;
  deliveryFee: number;
  total: number;
}

// The real total for the current cart, worked out by the server the same
// way it will be when the order is placed. Also refreshes saved prices, as
// vegetable rates change daily and a cart can sit on the phone for days.
export function useQuote(storeId: string | null, couponCode: string) {
  const { lines, updatePrices } = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const latest = useRef(0);
  const key = JSON.stringify(lines.map((l) => [l.variantId, l.qty]));

  const refresh = useCallback(async () => {
    const run = ++latest.current;
    const items = (JSON.parse(key) as [string, number][]).map(([variantId, qty]) => ({ variantId, qty }));
    if (!storeId || items.length === 0) {
      setQuote(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.post<Quote>(
        '/orders/quote',
        { storeId, items, ...(couponCode ? { couponCode } : {}) },
        false,
      );
      if (run !== latest.current) return;
      setQuote(res);
      updatePrices(res.items.filter((i) => i.unitPrice > 0));
    } catch (err) {
      if (run !== latest.current) return;
      setQuote(null);
      setError(err instanceof ApiError ? err.message : 'Could not work out the total.');
    } finally {
      if (run === latest.current) setLoading(false);
    }
  }, [storeId, couponCode, key, updatePrices]);

  useEffect(() => {
    setQuote(null); // never show a total that belongs to an older cart
    const timer = setTimeout(refresh, 250);
    return () => clearTimeout(timer);
  }, [refresh]);

  return { quote, loading, error, refresh };
}

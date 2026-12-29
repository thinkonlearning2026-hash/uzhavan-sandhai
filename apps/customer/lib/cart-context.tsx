import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CartLine } from './types';

const CART_KEY = 'fresh_basket_cart_v1';

interface CartContextValue {
  lines: CartLine[];
  itemCount: number;
  subtotal: number;
  mrpTotal: number;
  addItem: (line: Omit<CartLine, 'qty'>, qty?: number) => void;
  setQty: (variantId: string, qty: number) => void;
  removeItem: (variantId: string) => void;
  clear: () => void;
  getQty: (variantId: string) => number;
  // Brings saved lines up to today's prices.
  updatePrices: (prices: { variantId: string; unitPrice: number; mrp: number }[]) => void;
  ready: boolean;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(CART_KEY);
        if (stored) setLines(JSON.parse(stored));
      } finally {
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (ready) {
      AsyncStorage.setItem(CART_KEY, JSON.stringify(lines)).catch(() => {});
    }
  }, [lines, ready]);

  const addItem: CartContextValue['addItem'] = (line, qty = 1) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.variantId === line.variantId);
      if (existing) {
        return prev.map((l) =>
          l.variantId === line.variantId ? { ...l, qty: l.qty + qty } : l,
        );
      }
      return [...prev, { ...line, qty }];
    });
  };

  const setQty: CartContextValue['setQty'] = (variantId, qty) => {
    setLines((prev) => {
      if (qty <= 0) return prev.filter((l) => l.variantId !== variantId);
      return prev.map((l) => (l.variantId === variantId ? { ...l, qty } : l));
    });
  };

  const updatePrices: CartContextValue['updatePrices'] = useCallback((prices) => {
    const byId = new Map(prices.map((p) => [p.variantId, p]));
    setLines((prev) => {
      let changed = false;
      const next = prev.map((l) => {
        const p = byId.get(l.variantId);
        if (!p || (p.unitPrice === l.unitPrice && p.mrp === l.mrp)) return l;
        changed = true;
        return { ...l, unitPrice: p.unitPrice, mrp: p.mrp };
      });
      return changed ? next : prev;
    });
  }, []);

  const removeItem = (variantId: string) => {
    setLines((prev) => prev.filter((l) => l.variantId !== variantId));
  };

  const clear = () => setLines([]);

  const getQty = (variantId: string) => lines.find((l) => l.variantId === variantId)?.qty ?? 0;

  // A weighed line is one item however heavy: its qty is a fraction of a kg.
  const itemCount = useMemo(() => lines.reduce((sum, l) => sum + (l.isWeighed ? 1 : l.qty), 0), [lines]);
  const subtotal = useMemo(
    () => lines.reduce((sum, l) => sum + Math.round(l.unitPrice * l.qty), 0),
    [lines],
  );
  const mrpTotal = useMemo(() => lines.reduce((sum, l) => sum + Math.round(l.mrp * l.qty), 0), [lines]);

  return (
    <CartContext.Provider
      value={{ lines, itemCount, subtotal, mrpTotal, addItem, setQty, removeItem, clear, getQty, updatePrices, ready }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}

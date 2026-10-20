import { createContext, useContext, useEffect, useState, ReactNode, useMemo } from 'react';
import { Product, ProductVariant } from '../lib/types';

export interface CartLine {
  variantId: string;
  productId: string;
  productName: string;
  productSlug: string;
  variantLabel: string;
  unit: string;
  unitQty: string;
  price: number;
  mrp: number;
  qty: number;
  imageUrl: string | null;
}

interface CartContextValue {
  lines: CartLine[];
  count: number;
  subtotal: number;
  mrpTotal: number;
  addItem: (product: Product, variant: ProductVariant, qty?: number) => void;
  setQty: (variantId: string, qty: number) => void;
  removeItem: (variantId: string) => void;
  clear: () => void;
  getQty: (variantId: string) => number;
  couponCode: string;
  setCouponCode: (code: string) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

const STORAGE_KEY = 'fb_cart';
const COUPON_KEY = 'fb_coupon';

function load(): CartLine[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => load());
  const [couponCode, setCouponCodeState] = useState<string>(
    () => localStorage.getItem(COUPON_KEY) || '',
  );

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
  }, [lines]);

  useEffect(() => {
    localStorage.setItem(COUPON_KEY, couponCode);
  }, [couponCode]);

  function addItem(product: Product, variant: ProductVariant, qty = 1) {
    setLines((prev) => {
      const existing = prev.find((l) => l.variantId === variant.id);
      if (existing) {
        return prev.map((l) =>
          l.variantId === variant.id ? { ...l, qty: l.qty + qty } : l,
        );
      }
      return [
        ...prev,
        {
          variantId: variant.id,
          productId: product.id,
          productName: product.name,
          productSlug: product.slug,
          variantLabel: variant.label,
          unit: variant.unit,
          unitQty: variant.unitQty,
          price: variant.price,
          mrp: variant.mrp,
          qty,
          imageUrl: product.imageUrl,
        },
      ];
    });
  }

  function setQty(variantId: string, qty: number) {
    setLines((prev) => {
      if (qty <= 0) return prev.filter((l) => l.variantId !== variantId);
      return prev.map((l) => (l.variantId === variantId ? { ...l, qty } : l));
    });
  }

  function removeItem(variantId: string) {
    setLines((prev) => prev.filter((l) => l.variantId !== variantId));
  }

  function clear() {
    setLines([]);
    setCouponCodeState('');
  }

  function getQty(variantId: string) {
    return lines.find((l) => l.variantId === variantId)?.qty ?? 0;
  }

  function setCouponCode(code: string) {
    setCouponCodeState(code);
  }

  const count = useMemo(() => lines.reduce((sum, l) => sum + l.qty, 0), [lines]);
  const subtotal = useMemo(() => lines.reduce((sum, l) => sum + l.price * l.qty, 0), [lines]);
  const mrpTotal = useMemo(() => lines.reduce((sum, l) => sum + l.mrp * l.qty, 0), [lines]);

  return (
    <CartContext.Provider
      value={{
        lines,
        count,
        subtotal,
        mrpTotal,
        addItem,
        setQty,
        removeItem,
        clear,
        getQty,
        couponCode,
        setCouponCode,
      }}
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

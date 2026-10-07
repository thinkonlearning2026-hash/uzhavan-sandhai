import React, { createContext, useContext, useState } from 'react';

// Holds the coupon code the customer typed in on the Cart screen, carried
// forward to Checkout where it's actually sent on POST /orders. There's no
// endpoint to pre-validate a coupon — the API validates it only when the
// order is placed, returning a 400 with a message if it's invalid.
interface CouponContextValue {
  couponCode: string;
  setCouponCode: (code: string) => void;
}

const CouponContext = createContext<CouponContextValue | undefined>(undefined);

export function CouponProvider({ children }: { children: React.ReactNode }) {
  const [couponCode, setCouponCode] = useState('');
  return (
    <CouponContext.Provider value={{ couponCode, setCouponCode }}>
      {children}
    </CouponContext.Provider>
  );
}

export function useCartCoupon() {
  const ctx = useContext(CouponContext);
  if (!ctx) throw new Error('useCartCoupon must be used within CouponProvider');
  return ctx;
}

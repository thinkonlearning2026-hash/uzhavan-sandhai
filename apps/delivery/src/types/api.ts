// Shapes mirrored from the NestJS API (apps/api/src/**). Kept intentionally
// loose (optional fields) since this is a thin client, not the source of truth.

export type Role = 'CUSTOMER' | 'ADMIN' | 'STAFF' | 'BILLING' | 'RIDER';

export interface User {
  id: string;
  phone: string;
  name: string | null;
  email: string | null;
  role: Role;
  storeId: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Address {
  id: string;
  userId: string;
  label: string | null;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
  isDefault: boolean;
}

export interface OrderItem {
  id: string;
  orderId: string;
  variantId: string;
  nameSnapshot: string;
  qty: string | number;
  unitPrice: number;
  gstPercent: string | number;
  lineTotal: number;
}

export type OrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PACKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface Order {
  id: string;
  number: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  tax: number;
  total: number;
  paymentMethod: string;
  paymentStatus: string;
  placedAt: string;
  items: OrderItem[];
  address: Address | null;
  customer: { name: string | null; phone: string } | null;
  store?: { name: string; phone: string | null };
}

export interface Delivery {
  id: string;
  orderId: string;
  riderId: string | null;
  assignedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  fee: number;
  // The API never sends the delivery OTP to riders: the customer reads it
  // aloud at the door, and that proves the handover.
  order: Order;
}

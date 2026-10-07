// Shapes mirrored from apps/api/src (catalog, orders, stores). Amounts that
// come from the API (price, mrp, subtotal, total, etc.) are in paise.

export type Role = 'ADMIN' | 'STAFF' | 'BILLING' | 'CUSTOMER' | 'RIDER';

export interface AuthUserInfo {
  id: string;
  phone: string;
  name: string | null;
  email: string | null;
  role: Role;
  storeId: string | null;
  isActive: boolean;
}

export interface Store {
  id: string;
  name: string;
  code: string;
  address: string;
  gstin: string | null;
  fssaiNumber: string | null;
  phone: string | null;
  lat: number;
  lng: number;
  serviceRadiusKm: number;
  isOpen: boolean;
}

export interface ProductVariant {
  id: string;
  productId: string;
  label: string;
  unit: 'KG' | 'G' | 'PIECE' | string;
  unitQty: string | number;
  sku: string | null;
  barcode: string | null;
  mrp: number; // paise
  price: number; // paise
  gstPercent: string | number;
  isWeighed: boolean;
  isActive: boolean;
  inventory?: { stock: string | number; reserved: string | number; isListed: boolean }[];
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  categoryId: string;
  hsnCode: string | null;
  isActive: boolean;
  variants: ProductVariant[];
}

// A flattened product+variant pair used by the billing search box.
export interface SearchableItem {
  product: Product;
  variant: ProductVariant;
}

export interface OrderItem {
  id: string;
  orderId: string;
  variantId: string;
  nameSnapshot: string;
  qty: string | number;
  unitPrice: number; // paise
  gstPercent: string | number;
  lineTotal: number; // paise
}

export type PaymentMethod = 'CASH' | 'UPI_COUNTER' | 'CARD_COUNTER' | 'RAZORPAY' | 'COD';
export type OrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PACKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'REFUNDED' | 'FAILED';

export interface Order {
  id: string;
  number: string;
  source: 'ONLINE' | 'POS';
  storeId: string;
  customerId: string | null;
  addressId: string | null;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  deliveryFee: number;
  tax: number;
  total: number;
  couponId: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  placedAt: string;
  updatedAt: string;
  items: OrderItem[];
  customer?: { name: string | null; phone: string } | null;
}

export interface CreatePosOrderResponse {
  order: Order;
  razorpay: null;
}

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
  // Delivery fee rule. Only present when the store row came from GET
  // /stores (admin-only) — the non-admin placeholder store doesn't have
  // these, so treat as optional.
  freeDeliveryAboveAmount?: number; // paise
  flatDeliveryFee?: number; // paise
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
  discount: number; // includes negotiatedDiscount
  negotiatedDiscount?: number; // absent from servers older than v0.2
  deliveryFee: number;
  tax: number;
  total: number;
  couponId: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  placedAt: string;
  updatedAt: string;
  items: OrderItem[];
  customer?: { name: string | null; phone: string; address: string | null } | null;
}

export interface CreatePosOrderResponse {
  order: Order;
  razorpay: null;
}

// -- Returns --------------------------------------------------------------

// An OrderItem enriched by GET /returns/lookup/:number with how much of
// that line has already been returned, so the UI can cap the qty input.
export interface ReturnableOrderItem extends OrderItem {
  alreadyReturnedQty: number;
  // What was really paid for the line, after any bill discount.
  netAmount?: number;
}

// The shape returned by GET /returns/lookup/:number: an Order whose items
// carry alreadyReturnedQty.
export interface ReturnLookupOrder extends Omit<Order, 'items'> {
  items: ReturnableOrderItem[];
}

export interface ReturnItemRecord {
  id: string;
  returnId: string;
  orderItemId: string;
  qty: string | number;
  lineAmount: number; // paise
  orderItem: OrderItem;
}

export interface ReturnRecord {
  id: string;
  number: string; // credit note number, e.g. "MAIN-CN261008-0001"
  orderId: string;
  storeId: string;
  reason: string;
  refundMode: PaymentMethod;
  refundAmount: number; // paise
  createdBy: string | null;
  createdAt: string;
  items: ReturnItemRecord[];
  // Present on list()/get() responses, not on the create() response.
  order?: { number: string; source: 'ONLINE' | 'POS' } & Partial<Order>;
}

// -- Shifts -----------------------------------------------------------------

export interface Shift {
  id: string;
  storeId: string;
  openedBy: string;
  // Included by start/current/list; the close endpoint's response omits
  // this relation, so treat it as possibly absent everywhere.
  openedByUser?: { name: string | null; phone: string };
  openingCash: number; // paise
  closedAt: string | null;
  closingCash: number | null; // paise
  expectedCash: number | null; // paise
  notes: string | null;
  createdAt: string;
  // Only present on the `current` and `close` responses — sales by
  // payment method for the shift window so far (or, once closed, for
  // its full duration).
  paymentBreakdown?: { method: string; amount: number; count: number }[];
}

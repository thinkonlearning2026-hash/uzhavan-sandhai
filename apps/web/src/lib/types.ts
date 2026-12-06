export type Role = 'CUSTOMER' | 'ADMIN' | 'STAFF' | 'RIDER' | 'BILLING';

export interface User {
  id: string;
  phone: string;
  name: string | null;
  email: string | null;
  role: Role;
  storeId: string | null;
  isActive: boolean;
}

export type Unit = 'KG' | 'GRAM' | 'PIECE' | 'BUNCH' | 'LITRE' | 'PACK';

export interface StoreInventory {
  id: string;
  storeId: string;
  productId: string;
  stock: string;
  reserved: string;
  isListed: boolean;
}

export interface ProductVariant {
  id: string;
  productId: string;
  label: string;
  unit: Unit;
  unitQty: string;
  mrp: number;
  price: number;
  gstPercent: string;
  isWeighed: boolean;
  isActive: boolean;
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
  // Only present when the catalog endpoint was called with a storeId — one
  // row for that store's shared stock on this product.
  inventory?: StoreInventory[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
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

export type OrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PACKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type PaymentMethod = 'RAZORPAY' | 'COD' | 'CASH' | 'UPI_COUNTER' | 'CARD_COUNTER';

export interface OrderItem {
  id: string;
  orderId: string;
  variantId: string;
  nameSnapshot: string;
  qty: string;
  unitPrice: number;
  gstPercent: string;
  lineTotal: number;
}

export interface Delivery {
  id: string;
  orderId: string;
  riderId: string | null;
  assignedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  fee: number;
  otp: string | null;
  rider?: { id: string; user: { name: string | null; phone: string } } | null;
}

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
  paymentStatus: 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
  placedAt: string;
  items: OrderItem[];
  delivery?: Delivery | null;
  address?: Address | null;
  store?: { id: string; name: string; address: string };
}

export interface ServiceableResult {
  serviceable: boolean;
  distanceKm?: number;
  store?: { id: string; name: string; address: string };
}

// Small promo cards for the home picks grid — managed in Admin → Home
// Banners → "Home tiles". Same table as the hero slides.
export interface HomeTile {
  id: string;
  imageUrl: string | null;
  title: string | null;
  subtitle: string | null;
  bgColor: string | null;
  tag: string | null;
  linkType: 'CATEGORY' | 'PRODUCT' | 'SEARCH' | null;
  linkValue: string | null;
}

export interface ActiveCoupon {
  id: string;
  code: string;
  percentOff: number | null;
  flatOff: number | null;
  maxDiscount: number | null;
  minOrder: number;
}

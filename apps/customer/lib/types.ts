export type Role = 'CUSTOMER' | 'ADMIN' | 'STAFF' | 'BILLING' | 'RIDER';

export interface User {
  id: string;
  phone: string;
  name: string | null;
  email: string | null;
  role: Role;
  storeId: string | null;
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

export interface Coupon {
  id: string;
  code: string;
  percentOff: number | null;
  flatOff: number | null;
  maxDiscount: number | null;
  minOrder: number;
  validFrom: string;
  validTo: string;
  bannerImageUrl: string | null;
  bannerTitle: string | null;
  bannerSubtitle: string | null;
}

export interface StoreInventory {
  id: string;
  storeId: string;
  productId: string;
  stock: string;
  reserved: string;
  lowStockAt: string;
  isListed: boolean;
}

export interface ProductVariant {
  id: string;
  productId: string;
  label: string;
  unit: string;
  unitQty: string;
  sku: string | null;
  barcode: string | null;
  mrp: number; // paise
  price: number; // paise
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

export type PaymentMethod = 'COD' | 'RAZORPAY';

export interface OrderItemRow {
  id: string;
  orderId: string;
  variantId: string;
  nameSnapshot: string;
  qty: string;
  unitPrice: number;
  gstPercent: string;
  lineTotal: number;
}

export interface Rider {
  id: string;
  name?: string;
  phone?: string;
  user?: { name: string | null; phone: string };
}

export interface Delivery {
  id: string;
  orderId: string;
  riderId: string | null;
  rider?: Rider | null;
  assignedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  fee: number;
  otp: string | null;
}

export interface Order {
  id: string;
  number: string;
  source: string;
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
  paymentStatus: 'PENDING' | 'PAID' | 'REFUNDED';
  placedAt: string;
  items?: OrderItemRow[];
  delivery?: Delivery | null;
  address?: Address | null;
  store?: { name: string; phone: string | null };
}

export interface CartLine {
  variantId: string;
  productId: string;
  productName: string;
  variantLabel: string;
  unitPrice: number; // paise
  mrp: number; // paise
  qty: number;
  imageUrl: string | null;
  isWeighed: boolean;
  unitQty: string;
}

// Small promo cards for the home picks grid — managed in Admin → Home
// Banners → "Home tiles".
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

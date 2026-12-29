export type Unit = 'KG' | 'GRAM' | 'PIECE' | 'BUNCH' | 'LITRE' | 'PACK';

export type OrderStatus =
  | 'PLACED'
  | 'CONFIRMED'
  | 'PACKED'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export type PaymentMethod = 'RAZORPAY' | 'COD' | 'CASH' | 'UPI_COUNTER' | 'CARD_COUNTER';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface Category {
  id: string;
  name: string;
  slug: string;
  imageUrl: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface ProductVariant {
  id: string;
  productId: string;
  label: string;
  unit: Unit;
  unitQty: string | number;
  sku: string | null;
  barcode: string | null;
  mrp: number;
  price: number;
  gstPercent: string | number;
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
  // Only present when /catalog/products was called with a storeId — one
  // row for that store's shared stock on this product (across all its
  // variants/pack sizes).
  inventory?: { storeId: string; stock: string | number }[];
}

export type BroadcastAudience = 'ALL' | 'REPEAT' | 'WINBACK' | 'CATEGORY';
export type BroadcastStatus = 'PENDING' | 'SENT' | 'FAILED';

export interface Broadcast {
  id: string;
  storeId: string;
  title: string;
  body: string;
  imageUrl: string | null;
  audience: BroadcastAudience;
  categoryId: string | null;
  category?: { name: string } | null;
  status: BroadcastStatus;
  scheduledAt: string | null;
  sentAt: string | null;
  recipientCount: number;
  createdAt: string;
}

export interface StoreInventoryRow {
  id: string;
  storeId: string;
  productId: string;
  stock: string | number;
  reserved: string | number;
  lowStockAt: string | number;
  isListed: boolean;
  updatedAt: string;
  product: { id: string; name: string; variants: ProductVariant[] };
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

export interface Payment {
  id: string;
  orderId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  createdAt: string;
}

export interface Address {
  id: string;
  line1: string;
  line2: string | null;
  landmark: string | null;
  city: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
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
  customer?: { name: string | null; phone: string } | null;
  addressId: string | null;
  address?: Address | null;
  status: OrderStatus;
  subtotal: number;
  discount: number; // includes negotiatedDiscount
  negotiatedDiscount: number;
  deliveryFee: number;
  tax: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  placedAt: string;
  items: OrderItem[];
  payments?: Payment[];
  delivery?: Delivery | null;
}

export interface Rider {
  id: string;
  userId: string;
  storeId: string;
  isOnline: boolean;
  vehicle: string | null;
  lat: number | null;
  lng: number | null;
  user: { name: string | null; phone: string };
}

export interface RiderDeliveryHistoryItem {
  id: string;
  orderId: string;
  assignedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  fee: number;
  order: {
    id: string;
    number: string;
    status: OrderStatus;
    total: number;
    paymentMethod: PaymentMethod;
    placedAt: string;
    customer: { name: string | null; phone: string } | null;
  };
}

export interface RiderDetail {
  rider: Rider & { user: { name: string | null; phone: string; createdAt: string } };
  deliveries: RiderDeliveryHistoryItem[];
  stats: {
    totalAssigned: number;
    totalDelivered: number;
    totalCancelled: number;
    totalCollected: number;
  };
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
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
  bannerImageUrl: string | null;
  bannerTitle: string | null;
  bannerSubtitle: string | null;
}

export type StaffRole = 'STAFF' | 'BILLING';

export interface StaffMember {
  id: string;
  name: string | null;
  phone: string;
  role: StaffRole;
  isActive: boolean;
  createdAt: string;
}

export interface ReportSummary {
  range: { from: string; to: string };
  totalSales: number;
  totalOrders: number;
  avgOrderValue: number;
  gstCollected: number;
  byPaymentMethod: { key: PaymentMethod; count: number; amount: number }[];
  bySource: { key: 'ONLINE' | 'POS'; count: number; amount: number }[];
  topProducts: { name: string; qty: number; amount: number }[];
  salesByDay: { date: string; amount: number; orders: number }[];
}

export interface ProductSalesRow {
  productId: string;
  name: string;
  unit: Unit;
  qty: number;
  amount: number;
  orders: number;
  daily: Record<string, number>;
}

export interface ProductSales {
  range: { from: string; to: string };
  products: ProductSalesRow[];
}

export interface HeroBanner {
  id: string;
  storeId: string;
  imageUrl: string | null;
  title: string | null;
  subtitle: string | null;
  bgColor: string | null;
  placement: 'HERO' | 'TILE';
  tag: string | null;
  linkType: 'CATEGORY' | 'PRODUCT' | 'SEARCH' | null;
  linkValue: string | null;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

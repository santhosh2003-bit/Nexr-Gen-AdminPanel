/** Shared DTOs mirroring the backend API envelope and models.
 *  Ported verbatim from the mobile app so both clients stay in lockstep. */

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PageMeta & Record<string, unknown>;
}
export interface ApiError {
  success: false;
  error: { code: string; message: string; details?: unknown };
}
export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  status: string;
  emailVerified: boolean;
  roles?: string[];
  permissions?: string[];
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface AuthResult extends AuthTokens {
  user: AuthUser;
}

export interface ProductImage {
  id: string;
  url: string;
  publicId?: string | null;
  alt?: string | null;
  isPrimary: boolean;
  position: number;
}

export interface ProductVariant {
  id: string;
  sku: string;
  name: string;
  price?: string | null;
  salePrice?: string | null;
  options?: Record<string, string> | null;
}

export interface ProductInventory {
  quantity: number;
  reserved: number;
  warehouseId: string;
  reorderLevel?: number;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  shortDescription?: string | null;
  description?: string | null;
  price: string;
  salePrice?: string | null;
  unit?: string;
  taxRate: string;
  status: string;
  ratingAvg: string;
  ratingCount: number;
  attributes?: Record<string, unknown> | null;
  images: ProductImage[];
  variants?: ProductVariant[];
  inventory?: ProductInventory[];
  brand?: { id: string; name: string; slug: string } | null;
  category?: { id: string; name: string; slug: string } | null;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  imageUrl?: string | null;
  parentId?: string | null;
  position?: number;
  isActive?: boolean;
  children?: Category[];
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  logoUrl?: string | null;
  isActive?: boolean;
}

export type CouponType = 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING';

export interface Coupon {
  id: string;
  code: string;
  type: CouponType;
  value: string;
  minOrder?: string | null;
  maxDiscount?: string | null;
  usageLimit?: number | null;
  perUserLimit?: number;
  usedCount?: number;
  startsAt?: string | null;
  expiresAt?: string | null;
  isActive: boolean;
}

/** Result of a media upload — CDN url plus the Cloudinary public_id. */
export interface UploadResult {
  url: string;
  publicId: string;
}

export interface SiteAddress {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
}

/** Admin-managed organisation profile / app configuration. */
export interface SiteSettings {
  appName: string;
  tagline: string;
  about: string;
  ownerName: string;
  phone: string;
  supportPhone: string;
  whatsapp: string;
  email: string;
  hours: string;
  gst: string;
  establishedYear: string;
  address: SiteAddress;
  social: { website?: string; facebook?: string; instagram?: string };
}

export interface Feedback {
  id: string;
  userId?: string | null;
  name?: string | null;
  email?: string | null;
  rating?: number | null;
  category?: string | null;
  message: string;
  createdAt: string;
}

export type AdLinkType = 'none' | 'product' | 'category' | 'url';

export interface Advertisement {
  id: string;
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  linkType: AdLinkType;
  linkTarget?: string | null;
  ctaLabel?: string | null;
  isActive: boolean;
  position: number;
  startsAt?: string | null;
  endsAt?: string | null;
}

export type ProductRequestStatus = 'NEW' | 'CONTACTED' | 'CLOSED';

export interface ProductRequest {
  id: string;
  userId?: string | null;
  name?: string | null;
  phone: string;
  email?: string | null;
  items: string;
  note?: string | null;
  status: ProductRequestStatus;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  name: string;
  sku: string;
  unit?: string | null;
  quantity: number;
  unitPrice: string;
  lineTotal: string;
}

export type OrderStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'PACKED'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'RETURNED'
  | 'REFUNDED';

export interface Address {
  id: string;
  type: 'SHIPPING' | 'BILLING';
  fullName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  country: string;
  postalCode: string;
  isDefault: boolean;
}

export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  subtotal: string;
  discountTotal: string;
  taxTotal: string;
  shippingTotal: string;
  grandTotal: string;
  currency: string;
  placedAt: string;
  expectedDeliveryAt?: string | null;
  deliveredAt?: string | null;
  paidAt?: string | null;
  items: OrderItem[];
  address?: Address | null;
  statusHistory?: { status: OrderStatus; note?: string | null; createdAt: string }[];
  payments?: { method: string; status: string }[];
}

export interface AdminDashboard {
  users: number;
  products: number;
  orders: number;
  pendingOrders: number;
  revenue: number;
  warehousesLowStockWatch: number;
}

export interface RevenueByStatus {
  status: OrderStatus;
  orders: number;
  revenue: number;
}

export interface RevenueDaily {
  date: string;
  orders: number;
  revenue: number;
}

export interface Customer {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  status: string;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  orderCount: number;
  totalPaid: number;
}

export interface CustomerOrders {
  user: Omit<Customer, 'orderCount' | 'totalPaid'>;
  orders: Order[];
}

import { request, requestWithMeta } from './apiClient';
import type {
  AdminDashboard,
  Advertisement,
  AuthResult,
  AuthUser,
  Brand,
  Category,
  Coupon,
  Customer,
  CustomerOrders,
  Feedback,
  Order,
  PageMeta,
  Product,
  ProductRequest,
  RevenueByStatus,
  RevenueDaily,
  SiteSettings,
  UploadResult,
} from './types';

export interface Page<T> {
  items: T[];
  meta?: PageMeta;
}

export interface BulkItemResult { index: number; ok: boolean; id?: string; error?: string }
export interface BulkResponse { created: number; failed: number; results: BulkItemResult[] }

async function paged<T>(url: string, params?: Record<string, unknown>): Promise<Page<T>> {
  const res = await requestWithMeta<T[]>({ method: 'GET', url, params });
  return { items: res.data, meta: res.meta as PageMeta | undefined };
}

// ── Auth ───────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    request<AuthResult>({ method: 'POST', url: '/auth/login', data: { email, password } }),
  me: () => request<AuthUser>({ method: 'GET', url: '/auth/me' }),
  logout: (refreshToken?: string) =>
    request<{ success: boolean }>({ method: 'POST', url: '/auth/logout', data: { refreshToken } }),
};

// ── Public reads (for dropdowns / pickers) ─────────────
export const publicApi = {
  categories: () => request<Category[]>({ method: 'GET', url: '/categories' }),
  brands: () => request<Brand[]>({ method: 'GET', url: '/brands' }),
  settings: () => request<SiteSettings>({ method: 'GET', url: '/settings' }),
};

// ── Admin ──────────────────────────────────────────────
export const adminApi = {
  // Products
  products: (params?: Record<string, unknown>) => paged<Product>('/products/admin/all', params),
  createProduct: (data: Record<string, unknown>) =>
    request<Product>({ method: 'POST', url: '/products', data }),
  updateProduct: (id: string, data: Record<string, unknown>) =>
    request<Product>({ method: 'PATCH', url: `/products/${id}`, data }),
  deleteProduct: (id: string) =>
    request<{ success: boolean }>({ method: 'DELETE', url: `/products/${id}` }),
  bulkCreateProducts: (items: Record<string, unknown>[]) =>
    request<BulkResponse>({ method: 'POST', url: '/products/bulk', data: { items } }),
  addProductStock: (id: string, amount: number) =>
    request<Product>({ method: 'POST', url: `/products/${id}/stock/add`, data: { amount } }),
  addProductImage: (
    productId: string,
    data: { url: string; publicId?: string; alt?: string; position?: number; isPrimary?: boolean },
  ) => request<Product['images'][number]>({ method: 'POST', url: `/products/${productId}/images`, data }),
  removeProductImage: (productId: string, imageId: string) =>
    request<{ success: boolean }>({ method: 'DELETE', url: `/products/${productId}/images/${imageId}` }),

  // Analytics
  dashboard: () => request<AdminDashboard>({ method: 'GET', url: '/analytics/dashboard' }),
  revenueByStatus: () => request<RevenueByStatus[]>({ method: 'GET', url: '/analytics/revenue-by-status' }),
  revenueDaily: (days = 30) =>
    request<RevenueDaily[]>({ method: 'GET', url: '/analytics/revenue-daily', params: { days } }),

  // Customers
  customers: (params?: Record<string, unknown>) => paged<Customer>('/users/customers', params),
  customerOrders: (id: string) =>
    request<CustomerOrders>({ method: 'GET', url: `/users/${id}/orders` }),

  // Media upload — browser File → multipart/form-data. Returns CDN url + publicId.
  uploadImage: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return request<UploadResult>({
      method: 'POST',
      url: '/uploads',
      data: form,
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },

  // Categories
  categories: () =>
    request<Category[]>({ method: 'GET', url: '/categories', params: { includeInactive: true } }),
  createCategory: (data: Record<string, unknown>) =>
    request<Category>({ method: 'POST', url: '/categories', data }),
  updateCategory: (id: string, data: Record<string, unknown>) =>
    request<Category>({ method: 'PATCH', url: `/categories/${id}`, data }),
  deleteCategory: (id: string) =>
    request<{ success: boolean }>({ method: 'DELETE', url: `/categories/${id}` }),
  bulkCreateCategories: (items: Record<string, unknown>[]) =>
    request<BulkResponse>({ method: 'POST', url: '/categories/bulk', data: { items } }),

  // Brands
  brands: () =>
    request<Brand[]>({ method: 'GET', url: '/brands', params: { includeInactive: true } }),
  createBrand: (data: Record<string, unknown>) =>
    request<Brand>({ method: 'POST', url: '/brands', data }),
  updateBrand: (id: string, data: Record<string, unknown>) =>
    request<Brand>({ method: 'PATCH', url: `/brands/${id}`, data }),
  deleteBrand: (id: string) =>
    request<{ success: boolean }>({ method: 'DELETE', url: `/brands/${id}` }),
  bulkCreateBrands: (items: Record<string, unknown>[]) =>
    request<BulkResponse>({ method: 'POST', url: '/brands/bulk', data: { items } }),

  // Coupons
  coupons: () => request<Coupon[]>({ method: 'GET', url: '/coupons' }),
  createCoupon: (data: Record<string, unknown>) =>
    request<Coupon>({ method: 'POST', url: '/coupons', data }),
  updateCoupon: (id: string, data: Record<string, unknown>) =>
    request<Coupon>({ method: 'PATCH', url: `/coupons/${id}`, data }),
  deleteCoupon: (id: string) =>
    request<{ success: boolean }>({ method: 'DELETE', url: `/coupons/${id}` }),

  // Advertisements
  ads: () => request<Advertisement[]>({ method: 'GET', url: '/advertisements/admin/all' }),
  createAd: (data: Record<string, unknown>) =>
    request<Advertisement>({ method: 'POST', url: '/advertisements', data }),
  updateAd: (id: string, data: Record<string, unknown>) =>
    request<Advertisement>({ method: 'PATCH', url: `/advertisements/${id}`, data }),
  deleteAd: (id: string) =>
    request<{ success: boolean }>({ method: 'DELETE', url: `/advertisements/${id}` }),

  // Settings (business profile)
  updateSettings: (data: Partial<SiteSettings>) =>
    request<SiteSettings>({ method: 'PUT', url: '/settings', data }),

  // Feedback
  feedback: (params?: Record<string, unknown>) => paged<Feedback>('/feedback', params),

  // Product requests
  productRequests: (params?: Record<string, unknown>) => paged<ProductRequest>('/product-requests', params),
  setProductRequestStatus: (id: string, status: string) =>
    request<ProductRequest>({ method: 'PATCH', url: `/product-requests/${id}/status`, data: { status } }),

  // Orders
  orders: (params?: Record<string, unknown>) => paged<Order>('/orders/admin/all', params),
  updateOrderStatus: (
    id: string,
    status: string,
    opts?: { note?: string; expectedDeliveryAt?: string | null },
  ) =>
    request<Order>({
      method: 'PATCH',
      url: `/orders/${id}/status`,
      data: { status, ...(opts ?? {}) },
    }),
  markOrderPaid: (id: string, paid: boolean) =>
    request<Order>({ method: 'PATCH', url: `/orders/${id}/paid`, data: { paid } }),
};

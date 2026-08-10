/** Central React Query key factory. */
export const qk = {
  dashboard: () => ['dashboard'] as const,
  revenueByStatus: () => ['revenue-by-status'] as const,
  revenueDaily: (days?: number) => ['revenue-daily', days] as const,
  customers: (params?: unknown) => ['customers', params] as const,
  customerOrders: (id: string) => ['customer-orders', id] as const,
  products: (params?: unknown) => ['products', params] as const,
  categories: () => ['categories'] as const,
  brands: () => ['brands'] as const,
  coupons: () => ['coupons'] as const,
  ads: () => ['ads'] as const,
  feedback: (params?: unknown) => ['feedback', params] as const,
  productRequests: (params?: unknown) => ['product-requests', params] as const,
  orders: (params?: unknown) => ['orders', params] as const,
  settings: () => ['settings'] as const,
};

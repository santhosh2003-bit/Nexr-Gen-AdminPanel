import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, Mail, Phone } from 'lucide-react';
import { adminApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Loading, ErrorState, EmptyState, Badge, Modal } from '@/components/ui';
import type { Customer, OrderStatus } from '@/services/types';

const ORDER_STATUSES: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED', 'REFUNDED'];

const money = (n: string | number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const fmt = (s?: string | null) => (s ? new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const fullName = (c: { firstName: string | null; lastName: string | null }) =>
  [c.firstName, c.lastName].filter(Boolean).join(' ') || 'Customer';

export function CustomersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<Customer | null>(null);

  const params = { pageSize: 100, ...(search ? { search } : {}) };
  const query = useQuery({ queryKey: qk.customers(params), queryFn: () => adminApi.customers(params) });

  const detail = useQuery({
    queryKey: qk.customerOrders(active?.id ?? ''),
    queryFn: () => adminApi.customerOrders(active!.id),
    enabled: !!active,
  });

  // Refresh this customer's orders + anything revenue-related after a change.
  const refresh = () => {
    if (active) queryClient.invalidateQueries({ queryKey: qk.customerOrders(active.id) });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    queryClient.invalidateQueries({ queryKey: ['customers'] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    queryClient.invalidateQueries({ queryKey: ['revenue-daily'] });
  };

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => adminApi.updateOrderStatus(id, status),
    onSuccess: refresh,
    onError: (e) => alert(e instanceof Error ? e.message : 'Could not update status'),
  });

  const setPaid = useMutation({
    mutationFn: ({ id, paid }: { id: string; paid: boolean }) => adminApi.markOrderPaid(id, paid),
    onSuccess: refresh,
  });

  const items = query.data?.items ?? [];

  return (
    <div>
      <PageHeader title="Customers" subtitle="Your customers and their order history." />

      <div className="mb-4 flex items-center gap-2 rounded-xl border border-line bg-white px-3">
        <Search size={16} className="text-muted" />
        <input
          className="w-full bg-transparent py-2 text-sm outline-none"
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {query.isLoading ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} />
      ) : !items.length ? (
        <EmptyState title="No customers yet" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-bg text-left text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="px-4 py-3 font-semibold">Contact</th>
                <th className="px-4 py-3 font-semibold">Orders</th>
                <th className="px-4 py-3 font-semibold">Total paid</th>
                <th className="px-4 py-3 font-semibold">Joined</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {items.map((c: Customer) => (
                <tr key={c.id} className="border-t border-line hover:bg-bg/50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">{fullName(c)}</p>
                    <p className="text-xs text-muted">{c.email}</p>
                  </td>
                  <td className="px-4 py-3 text-muted">{c.phone || '—'}</td>
                  <td className="px-4 py-3">{c.orderCount}</td>
                  <td className="px-4 py-3 font-semibold">{money(c.totalPaid)}</td>
                  <td className="px-4 py-3 text-muted">{fmt(c.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => setActive(c)} className="btn-outline !py-1.5">View orders</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={!!active} onClose={() => setActive(null)} title={active ? fullName(active) : ''} wide
        footer={<button onClick={() => setActive(null)} className="btn-outline">Close</button>}>
        {active ? (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-4 text-sm">
              <span className="flex items-center gap-1 text-muted"><Mail size={14} /> {active.email}</span>
              {active.phone ? <span className="flex items-center gap-1 text-muted"><Phone size={14} /> {active.phone}</span> : null}
              <Badge tone={active.status === 'ACTIVE' ? 'green' : 'neutral'}>{active.status}</Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-line bg-bg p-3">
                <p className="text-xs text-muted">Orders</p>
                <p className="text-lg font-bold text-ink">{active.orderCount}</p>
              </div>
              <div className="rounded-xl border border-line bg-bg p-3">
                <p className="text-xs text-muted">Total paid</p>
                <p className="text-lg font-bold text-ink">{money(active.totalPaid)}</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-sm font-semibold text-ink">Order history</p>
              {detail.isLoading ? (
                <Loading />
              ) : !detail.data?.orders.length ? (
                <p className="text-sm text-muted">No orders yet.</p>
              ) : (
                <div className="max-h-72 overflow-auto rounded-xl border border-line">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-bg text-left text-muted">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Order</th>
                        <th className="px-3 py-2 font-semibold">Placed</th>
                        <th className="px-3 py-2 font-semibold">Items</th>
                        <th className="px-3 py-2 font-semibold">Total</th>
                        <th className="px-3 py-2 font-semibold">Status</th>
                        <th className="px-3 py-2 font-semibold">Paid</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.data.orders.map((o) => (
                        <tr key={o.id} className="border-t border-line">
                          <td className="px-3 py-2 font-semibold text-ink">#{o.orderNumber}</td>
                          <td className="px-3 py-2 text-muted">{fmt(o.placedAt)}</td>
                          <td className="px-3 py-2">{o.items.length}</td>
                          <td className="px-3 py-2 font-semibold">{money(o.grandTotal)}</td>
                          <td className="px-3 py-2">
                            <select
                              className="rounded-lg border border-line bg-white px-2 py-1 text-xs outline-none focus:border-primary"
                              value={o.status}
                              disabled={updateStatus.isPending}
                              onChange={(e) => updateStatus.mutate({ id: o.id, status: e.target.value })}
                            >
                              {ORDER_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            {o.paidAt ? (
                              <button onClick={() => setPaid.mutate({ id: o.id, paid: false })} disabled={setPaid.isPending} title="Click to mark unpaid">
                                <Badge tone="green">Paid</Badge>
                              </button>
                            ) : (
                              <button
                                onClick={() => setPaid.mutate({ id: o.id, paid: true })}
                                disabled={setPaid.isPending}
                                className="rounded-lg border border-primary px-2 py-0.5 text-xs font-semibold text-primary hover:bg-primary/10"
                              >
                                Mark paid
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

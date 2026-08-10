import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Loading, ErrorState, EmptyState, Badge, Modal, Spinner } from '@/components/ui';
import type { Order, OrderStatus } from '@/services/types';

const money = (n: string | number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const fmtDate = (s?: string | null) => (s ? new Date(s).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

const STATUSES: OrderStatus[] = ['PENDING', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'RETURNED', 'REFUNDED'];
const TONE: Record<OrderStatus, 'green' | 'amber' | 'red' | 'blue' | 'neutral'> = {
  PENDING: 'amber', CONFIRMED: 'blue', PACKED: 'blue', SHIPPED: 'blue',
  DELIVERED: 'green', CANCELLED: 'red', RETURNED: 'red', REFUNDED: 'neutral',
};

export function OrdersPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: qk.orders({ pageSize: 100 }), queryFn: () => adminApi.orders({ pageSize: 100 }) });
  const [active, setActive] = useState<Order | null>(null);
  const [status, setStatus] = useState<OrderStatus>('PENDING');
  const [note, setNote] = useState('');
  const [delivery, setDelivery] = useState('');

  const update = useMutation({
    mutationFn: () =>
      adminApi.updateOrderStatus(active!.id, status, {
        note: note || undefined,
        expectedDeliveryAt: delivery ? new Date(delivery).toISOString() : undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      setActive(null);
    },
  });

  const setPaid = useMutation({
    mutationFn: ({ id, paid }: { id: string; paid: boolean }) => adminApi.markOrderPaid(id, paid),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['revenue-daily'] });
      setActive((a) => (a && a.id === updated.id ? updated : a));
    },
  });

  const openOrder = (o: Order) => {
    setActive(o);
    setStatus(o.status);
    setNote('');
    setDelivery(o.expectedDeliveryAt ? o.expectedDeliveryAt.slice(0, 10) : '');
  };

  const items = query.data?.items ?? [];

  return (
    <div>
      <PageHeader title="Orders" subtitle="Track and fulfil customer orders." />

      {query.isLoading ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} />
      ) : !items.length ? (
        <EmptyState title="No orders yet" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-bg text-left text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Placed</th>
                <th className="px-4 py-3 font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Delivery</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Payment</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {items.map((o: Order) => (
                <tr key={o.id} className="border-t border-line hover:bg-bg/50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-ink">#{o.orderNumber}</p>
                    <p className="text-xs text-muted">{o.items.length} item(s)</p>
                  </td>
                  <td className="px-4 py-3 text-muted">{fmtDate(o.placedAt)}</td>
                  <td className="px-4 py-3 font-semibold">{money(o.grandTotal)}</td>
                  <td className="px-4 py-3 text-muted">{fmtDate(o.expectedDeliveryAt)}</td>
                  <td className="px-4 py-3"><Badge tone={TONE[o.status]}>{o.status}</Badge></td>
                  <td className="px-4 py-3">
                    {o.paidAt ? (
                      <button
                        onClick={() => setPaid.mutate({ id: o.id, paid: false })}
                        disabled={setPaid.isPending}
                        title="Click to mark unpaid"
                      >
                        <Badge tone="green">Paid</Badge>
                      </button>
                    ) : (
                      <button
                        onClick={() => setPaid.mutate({ id: o.id, paid: true })}
                        disabled={setPaid.isPending}
                        className="rounded-lg border border-primary px-2 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
                      >
                        Mark paid
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button onClick={() => openOrder(o)} className="btn-outline !py-1.5">Manage</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={!!active}
        onClose={() => setActive(null)}
        title={active ? `Order #${active.orderNumber}` : ''}
        footer={
          <>
            <button onClick={() => setActive(null)} className="btn-outline">Close</button>
            <button onClick={() => update.mutate()} disabled={update.isPending} className="btn-primary">
              {update.isPending ? <Spinner /> : null} Update order
            </button>
          </>
        }
      >
        {active ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-bg p-3 text-sm">
              {active.items.map((it) => (
                <div key={it.id} className="flex justify-between py-0.5">
                  <span className="text-ink">{it.quantity} × {it.name}</span>
                  <span className="text-muted">{money(it.lineTotal)}</span>
                </div>
              ))}
              <div className="mt-2 flex justify-between border-t border-line pt-2 font-semibold">
                <span>Total</span><span>{money(active.grandTotal)}</span>
              </div>
            </div>

            {active.address ? (
              <div className="text-sm text-muted">
                <span className="font-semibold text-ink">{active.address.fullName}</span> · {active.address.phone}
                <br />
                {active.address.line1}, {active.address.city}, {active.address.state} {active.address.postalCode}
              </div>
            ) : null}

            <div className="flex items-center justify-between rounded-xl border border-line bg-bg px-3 py-2">
              <span className="flex items-center gap-2 text-sm">
                Payment {active.paidAt ? <Badge tone="green">Paid</Badge> : <Badge tone="amber">Unpaid</Badge>}
              </span>
              <button
                onClick={() => setPaid.mutate({ id: active.id, paid: !active.paidAt })}
                disabled={setPaid.isPending}
                className={active.paidAt ? 'btn-outline !py-1.5' : 'btn-primary !py-1.5'}
              >
                {active.paidAt ? 'Mark unpaid' : 'Mark as paid'}
              </button>
            </div>

            <label className="block">
              <span className="label">Status</span>
              <select className="input" value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="label">Expected delivery date</span>
              <input type="date" className="input" value={delivery} onChange={(e) => setDelivery(e.target.value)} />
            </label>
            <label className="block">
              <span className="label">Note (optional)</span>
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Visible in order history" />
            </label>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}

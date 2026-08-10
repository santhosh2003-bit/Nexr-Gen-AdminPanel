import { useQuery } from '@tanstack/react-query';
import { Users, Package, Receipt, Clock, IndianRupee, AlertTriangle } from 'lucide-react';
import { adminApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Loading, ErrorState, Badge } from '@/components/ui';

const money = (n: number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

const STAT_ICONS = { users: Users, products: Package, orders: Receipt, pendingOrders: Clock, revenue: IndianRupee, warehousesLowStockWatch: AlertTriangle };

export function DashboardPage() {
  const dashboard = useQuery({ queryKey: qk.dashboard(), queryFn: adminApi.dashboard });
  const revenue = useQuery({ queryKey: qk.revenueByStatus(), queryFn: adminApi.revenueByStatus });
  const daily = useQuery({ queryKey: qk.revenueDaily(30), queryFn: () => adminApi.revenueDaily(30) });

  if (dashboard.isLoading) return <Loading />;
  if (dashboard.error) return <ErrorState error={dashboard.error} />;
  const d = dashboard.data!;

  const cards: { label: string; value: string; icon: keyof typeof STAT_ICONS }[] = [
    { label: 'Customers', value: String(d.users), icon: 'users' },
    { label: 'Products', value: String(d.products), icon: 'products' },
    { label: 'Total orders', value: String(d.orders), icon: 'orders' },
    { label: 'Pending orders', value: String(d.pendingOrders), icon: 'pendingOrders' },
    { label: 'Revenue (paid)', value: money(d.revenue), icon: 'revenue' },
    { label: 'Low-stock watch', value: String(d.warehousesLowStockWatch), icon: 'warehousesLowStockWatch' },
  ];

  return (
    <div>
      <PageHeader title="Overview" subtitle="Your store at a glance." />

      <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
        {cards.map((c) => {
          const Icon = STAT_ICONS[c.icon];
          return (
            <div key={c.label} className="card">
              <div className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon size={20} />
              </div>
              <p className="text-2xl font-bold text-ink">{c.value}</p>
              <p className="text-sm text-muted">{c.label}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-8">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-lg font-bold text-ink">Revenue by day</h2>
          <span className="text-xs text-muted">paid orders · last 30 days</span>
        </div>
        {daily.isLoading ? (
          <Loading />
        ) : daily.data && daily.data.length ? (
          (() => {
            const max = Math.max(...daily.data.map((r) => r.revenue), 1);
            return (
              <div className="space-y-2 rounded-2xl border border-line bg-white p-4">
                {daily.data.map((r) => (
                  <div key={r.date} className="flex items-center gap-3">
                    <span className="w-24 shrink-0 text-xs text-muted">
                      {new Date(r.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                    </span>
                    <div className="h-4 flex-1 overflow-hidden rounded bg-bg">
                      <div className="h-full rounded bg-primary" style={{ width: `${(r.revenue / max) * 100}%` }} />
                    </div>
                    <span className="w-24 shrink-0 text-right text-xs font-semibold text-ink">{money(r.revenue)}</span>
                    <span className="w-14 shrink-0 text-right text-xs text-muted">{r.orders} ord</span>
                  </div>
                ))}
              </div>
            );
          })()
        ) : (
          <p className="rounded-2xl border border-dashed border-line bg-white py-8 text-center text-sm text-muted">
            No paid orders yet. Mark orders as paid to see revenue here.
          </p>
        )}
      </div>

      <div className="mt-8">
        <h2 className="mb-3 text-lg font-bold text-ink">Revenue by order status</h2>
        {revenue.isLoading ? (
          <Loading />
        ) : revenue.data && revenue.data.length ? (
          <div className="overflow-hidden rounded-2xl border border-line bg-white">
            <table className="w-full text-sm">
              <thead className="bg-bg text-left text-muted">
                <tr>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Orders</th>
                  <th className="px-4 py-3 font-semibold">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {revenue.data.map((r) => (
                  <tr key={r.status} className="border-t border-line">
                    <td className="px-4 py-3"><Badge tone="blue">{r.status}</Badge></td>
                    <td className="px-4 py-3">{r.orders}</td>
                    <td className="px-4 py-3 font-semibold">{money(r.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted">No revenue data yet.</p>
        )}
      </div>
    </div>
  );
}

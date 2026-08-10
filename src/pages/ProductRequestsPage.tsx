import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Phone, Mail } from 'lucide-react';
import { adminApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Loading, ErrorState, EmptyState, Badge } from '@/components/ui';
import type { ProductRequest, ProductRequestStatus } from '@/services/types';

const STATUSES: ProductRequestStatus[] = ['NEW', 'CONTACTED', 'CLOSED'];
const TONE: Record<ProductRequestStatus, 'amber' | 'blue' | 'neutral'> = { NEW: 'amber', CONTACTED: 'blue', CLOSED: 'neutral' };
const fmt = (s: string) => new Date(s).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export function ProductRequestsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: qk.productRequests({ pageSize: 100 }), queryFn: () => adminApi.productRequests({ pageSize: 100 }) });

  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => adminApi.setProductRequestStatus(id, status),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['product-requests'] }),
  });

  const items = query.data?.items ?? [];

  return (
    <div>
      <PageHeader title="Product requests" subtitle="Customers asking for products — reach out and fulfil." />

      {query.isLoading ? <Loading /> : query.error ? <ErrorState error={query.error} /> : !items.length ? (
        <EmptyState title="No product requests yet" />
      ) : (
        <div className="space-y-3">
          {items.map((r: ProductRequest) => (
            <div key={r.id} className="card">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-ink">{r.name || 'Customer'}</p>
                    <Badge tone={TONE[r.status]}>{r.status}</Badge>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{r.items}</p>
                  {r.note ? <p className="mt-1 text-sm text-muted">Note: {r.note}</p> : null}
                  <p className="mt-2 text-xs text-muted">{fmt(r.createdAt)}</p>
                </div>
                <select
                  className="input w-36"
                  value={r.status}
                  onChange={(e) => setStatus.mutate({ id: r.id, status: e.target.value })}
                >
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="mt-3 flex gap-2">
                <a href={`tel:${r.phone}`} className="btn-outline !py-1.5"><Phone size={15} /> {r.phone}</a>
                {r.email ? <a href={`mailto:${r.email}`} className="btn-outline !py-1.5"><Mail size={15} /> Email</a> : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

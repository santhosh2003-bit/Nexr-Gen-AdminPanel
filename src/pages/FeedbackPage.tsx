import { useQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { adminApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Loading, ErrorState, EmptyState, Badge } from '@/components/ui';
import type { Feedback } from '@/services/types';

const fmt = (s: string) => new Date(s).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export function FeedbackPage() {
  const query = useQuery({ queryKey: qk.feedback({ pageSize: 100 }), queryFn: () => adminApi.feedback({ pageSize: 100 }) });
  const items = query.data?.items ?? [];

  return (
    <div>
      <PageHeader title="Feedback" subtitle="What customers are telling you." />

      {query.isLoading ? <Loading /> : query.error ? <ErrorState error={query.error} /> : !items.length ? (
        <EmptyState title="No feedback yet" />
      ) : (
        <div className="space-y-3">
          {items.map((f: Feedback) => (
            <div key={f.id} className="card">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-ink">{f.name || 'Anonymous'}</p>
                    {f.category ? <Badge tone="blue">{f.category}</Badge> : null}
                  </div>
                  {f.email ? <p className="text-xs text-muted">{f.email}</p> : null}
                </div>
                {f.rating != null ? (
                  <div className="flex items-center gap-1 text-warning">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} size={15} fill={i < (f.rating ?? 0) ? 'currentColor' : 'none'} />
                    ))}
                  </div>
                ) : null}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{f.message}</p>
              <p className="mt-2 text-xs text-muted">{fmt(f.createdAt)}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Search, Upload } from 'lucide-react';
import { adminApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Loading, ErrorState, EmptyState, Badge, Spinner, confirmAction } from '@/components/ui';
import { BulkImportModal } from '@/components/BulkImportModal';
import { productConfig } from '@/lib/bulkImport';
import type { Product } from '@/services/types';

const money = (n: string | number) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
/** Available to sell = quantity − reserved, summed across warehouses. */
const availableStock = (p: Product) =>
  (p.inventory ?? []).reduce((sum, i) => sum + (Number(i.quantity) - Number(i.reserved)), 0);
/** The product's low-stock threshold (max reorder level), default 5. */
const lowStockAt = (p: Product) =>
  Math.max(0, ...(p.inventory ?? []).map((i) => i.reorderLevel ?? 0)) || 5;

const STATUS_TONE: Record<string, 'green' | 'amber' | 'red' | 'neutral'> = {
  ACTIVE: 'green',
  DRAFT: 'neutral',
  OUT_OF_STOCK: 'amber',
  ARCHIVED: 'red',
};

export function ProductsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [bulkOpen, setBulkOpen] = useState(false);

  const params = { pageSize: 100, ...(search ? { search } : {}) };
  const query = useQuery({ queryKey: qk.products(params), queryFn: () => adminApi.products(params) });

  const del = useMutation({
    mutationFn: (id: string) => adminApi.deleteProduct(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
  });

  const items = query.data?.items ?? [];

  return (
    <div>
      <PageHeader
        title="All products"
        subtitle="Manage your catalog."
        action={
          <div className="flex gap-2">
            <button onClick={() => setBulkOpen(true)} className="btn-outline">
              <Upload size={16} /> Bulk import
            </button>
            <button onClick={() => navigate('/products/new')} className="btn-primary">
              <Plus size={16} /> New product
            </button>
          </div>
        }
      />

      <BulkImportModal open={bulkOpen} onClose={() => setBulkOpen(false)} config={productConfig} />

      <div className="mb-4 flex items-center gap-2 rounded-xl border border-line bg-white px-3">
        <Search size={16} className="text-muted" />
        <input
          className="w-full bg-transparent py-2 text-sm outline-none"
          placeholder="Search by name or SKU…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {query.isLoading ? (
        <Loading />
      ) : query.error ? (
        <ErrorState error={query.error} />
      ) : !items.length ? (
        <EmptyState title="No products" hint="Create your first product to get started." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-bg text-left text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Product</th>
                <th className="px-4 py-3 font-semibold">SKU</th>
                <th className="px-4 py-3 font-semibold">Price</th>
                <th className="px-4 py-3 font-semibold">Stock</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {items.map((p: Product) => (
                <tr key={p.id} className="border-t border-line hover:bg-bg/50">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <img
                        src={p.images?.[0]?.url || 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2240%22 height=%2240%22/>'}
                        alt=""
                        className="h-10 w-10 rounded-lg border border-line object-cover"
                      />
                      <div>
                        <p className="font-semibold text-ink">{p.name}</p>
                        <p className="text-xs text-muted">{p.category?.name ?? '—'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-muted">{p.sku}</td>
                  <td className="px-4 py-3 font-semibold">
                    {money(p.salePrice || p.price)}
                    <span className="text-xs font-normal text-muted"> /{p.unit || 'kg'}</span>
                  </td>
                  <td className="px-4 py-3">
                    {(() => {
                      const s = availableStock(p);
                      const low = lowStockAt(p);
                      return (
                        <span className={`font-semibold ${s <= 0 ? 'text-danger' : s <= low ? 'text-warning' : 'text-ink'}`}>
                          {s} <span className="text-xs font-normal text-muted">{p.unit || 'kg'}</span>
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={STATUS_TONE[p.status] ?? 'neutral'}>{p.status}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button
                        onClick={() => navigate(`/products/${p.id}/edit`, { state: { product: p } })}
                        className="rounded-lg p-2 text-primary hover:bg-primary/10"
                        aria-label="Edit"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => {
                          if (confirmAction(`Delete "${p.name}"? This archives the product.`)) del.mutate(p.id);
                        }}
                        disabled={del.isPending}
                        className="rounded-lg p-2 text-danger hover:bg-danger/10"
                        aria-label="Delete"
                      >
                        {del.isPending && del.variables === p.id ? <Spinner /> : <Trash2 size={16} />}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { adminApi, publicApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Field, Spinner, ErrorState } from '@/components/ui';
import { ImageUploader, type UploadedImage } from '@/components/ImageUploader';
import type { Product } from '@/services/types';

const STATUSES = ['DRAFT', 'ACTIVE', 'ARCHIVED', 'OUT_OF_STOCK'] as const;

export function ProductFormPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const location = useLocation();
  const product = (location.state as { product?: Product } | null)?.product;

  const categories = useQuery({ queryKey: qk.categories(), queryFn: publicApi.categories });
  const brands = useQuery({ queryKey: qk.brands(), queryFn: publicApi.brands });

  const [form, setForm] = useState({
    name: product?.name ?? '',
    sku: product?.sku ?? '',
    shortDescription: product?.shortDescription ?? '',
    description: product?.description ?? '',
    price: product ? String(product.price) : '0',
    salePrice: product?.salePrice ? String(product.salePrice) : '',
    unit: product?.unit ?? 'kg',
    taxRate: product ? String(product.taxRate) : '18',
    categoryId: product?.category?.id ?? '',
    brandId: product?.brand?.id ?? '',
    status: product?.status ?? 'ACTIVE',
    stock: String(product?.inventory?.reduce((s, i) => s + i.quantity, 0) ?? 0),
    lowStockThreshold: String(Math.max(0, ...(product?.inventory ?? []).map((i) => i.reorderLevel ?? 0))),
  });
  const [addAmount, setAddAmount] = useState('');

  const [images, setImages] = useState<UploadedImage[]>(
    product?.images.map((i) => ({ url: i.url, publicId: i.publicId })) ?? [],
  );
  const [error, setError] = useState<string | null>(null);

  // Current stock context (edit mode): total quantity, reserved by open orders, available.
  const reservedQty = product?.inventory?.reduce((s, i) => s + i.reserved, 0) ?? 0;
  const availableQty = (product?.inventory?.reduce((s, i) => s + i.quantity, 0) ?? 0) - reservedQty;

  const set = (key: keyof typeof form, value: string) => setForm((s) => ({ ...s, [key]: value }));

  const originalImages = useMemo(
    () => product?.images.map((i) => ({ id: i.id, url: i.url })) ?? [],
    [product],
  );

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name,
        sku: form.sku,
        shortDescription: form.shortDescription || undefined,
        description: form.description || undefined,
        price: Number(form.price),
        salePrice: form.salePrice ? Number(form.salePrice) : undefined,
        unit: form.unit.trim() || 'kg',
        taxRate: form.taxRate ? Number(form.taxRate) : undefined,
        categoryId: form.categoryId,
        brandId: form.brandId || undefined,
        status: form.status,
        stock: form.stock !== '' ? Number(form.stock) : undefined,
        lowStockThreshold: form.lowStockThreshold !== '' ? Number(form.lowStockThreshold) : undefined,
      };

      if (product) {
        await adminApi.updateProduct(product.id, payload);
        // Diff images: remove dropped ones, add new ones.
        const currentUrls = images.map((i) => i.url);
        await Promise.all(
          originalImages
            .filter((o) => !currentUrls.includes(o.url))
            .map((o) => adminApi.removeProductImage(product.id, o.id)),
        );
        const originalUrls = originalImages.map((o) => o.url);
        await Promise.all(
          images
            .filter((i) => !originalUrls.includes(i.url))
            .map((i, position) =>
              adminApi.addProductImage(product.id, {
                url: i.url,
                publicId: i.publicId ?? undefined,
                position,
                isPrimary: originalImages.length === 0 && position === 0,
              }),
            ),
        );
      } else {
        await adminApi.createProduct({
          ...payload,
          images: images.map((i, position) => ({
            url: i.url,
            publicId: i.publicId ?? undefined,
            position,
            isPrimary: position === 0,
          })),
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      navigate('/products');
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Unable to save'),
  });

  // Quick restock — adds to the current total (doesn't replace it).
  const addStock = useMutation({
    mutationFn: (amount: number) => adminApi.addProductStock(product!.id, amount),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      const total = updated.inventory?.reduce((s, i) => s + i.quantity, 0) ?? 0;
      setForm((f) => ({ ...f, stock: String(total) }));
      setAddAmount('');
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Could not add stock'),
  });

  const handleSave = () => {
    if (!form.name || !form.sku || !form.categoryId) {
      setError('Name, SKU, and category are required.');
      return;
    }
    setError(null);
    save.mutate();
  };

  return (
    <div>
      <PageHeader
        title={product ? 'Edit product' : 'Create product'}
        subtitle="Add clear catalog information customers can trust."
        action={
          <div className="flex gap-2">
            <button onClick={() => navigate('/products')} className="btn-outline">Cancel</button>
            <button onClick={handleSave} disabled={save.isPending} className="btn-primary">
              {save.isPending ? <Spinner /> : null} {product ? 'Save changes' : 'Create product'}
            </button>
          </div>
        }
      />

      {error ? <div className="mb-4"><ErrorState error={new Error(error)} /></div> : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="card space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Product details</p>
            <Field label="Name">
              <input className="input" value={form.name} onChange={(e) => set('name', e.target.value)} />
            </Field>
            <Field label="SKU">
              <input className="input" value={form.sku} onChange={(e) => set('sku', e.target.value)} />
            </Field>
            <Field label="Short description">
              <input className="input" value={form.shortDescription} onChange={(e) => set('shortDescription', e.target.value)} />
            </Field>
            <Field label="Description">
              <textarea className="input min-h-28" value={form.description} onChange={(e) => set('description', e.target.value)} />
            </Field>
          </div>

          <div className="card">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted">Product images</p>
            <ImageUploader
              value={images}
              onChange={setImages}
              max={6}
              onRemove={async (img) => {
                const existing = originalImages.find((o) => o.url === img.url);
                if (existing && product) {
                  await adminApi.removeProductImage(product.id, existing.id);
                  queryClient.invalidateQueries({ queryKey: ['products'] });
                }
              }}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="card space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Pricing</p>
            <Field label="Price (₹)">
              <input className="input" inputMode="decimal" value={form.price} onChange={(e) => set('price', e.target.value)} />
            </Field>
            <Field label="Sale price (₹, optional)">
              <input className="input" inputMode="decimal" value={form.salePrice} onChange={(e) => set('salePrice', e.target.value)} />
            </Field>
            <Field label="Unit (kg, g, piece…)">
              <input className="input" value={form.unit} onChange={(e) => set('unit', e.target.value)} />
            </Field>
            <Field label="Tax rate (%)">
              <input className="input" inputMode="decimal" value={form.taxRate} onChange={(e) => set('taxRate', e.target.value)} />
            </Field>
            <Field label="Stock quantity (total available to sell)">
              <input className="input" inputMode="numeric" value={form.stock} onChange={(e) => set('stock', e.target.value)} />
            </Field>
            {product ? (
              <>
                <p className="-mt-2 text-xs text-muted">
                  In stock now: <b className="text-ink">{availableQty}</b> {form.unit || 'kg'}
                  {reservedQty > 0 ? ` · ${reservedQty} reserved by open orders` : ''}. This is the running total — it drops
                  automatically as orders come in.
                </p>
                {/* Quick restock — add to the total without replacing it. */}
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <span className="label">Restock (add to total)</span>
                    <input
                      className="input"
                      inputMode="numeric"
                      placeholder="e.g. 30"
                      value={addAmount}
                      onChange={(e) => setAddAmount(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn-outline"
                    disabled={addStock.isPending || !addAmount || Number.isNaN(Number(addAmount))}
                    onClick={() => addStock.mutate(Number(addAmount))}
                  >
                    {addStock.isPending ? <Spinner /> : <Plus size={16} />} Add
                  </button>
                </div>
              </>
            ) : null}
            <Field label="Low-stock alert at">
              <input className="input" inputMode="numeric" value={form.lowStockThreshold} onChange={(e) => set('lowStockThreshold', e.target.value)} />
            </Field>
          </div>

          <div className="card space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Organise</p>
            <Field label="Category">
              <select className="input" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
                <option value="">Select category…</option>
                {(categories.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Brand (optional)">
              <select className="input" value={form.brandId} onChange={(e) => set('brandId', e.target.value)}>
                <option value="">No brand</option>
                {(brands.data ?? []).map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Status">
              <select className="input" value={form.status} onChange={(e) => set('status', e.target.value)}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
          </div>
        </div>
      </div>
    </div>
  );
}

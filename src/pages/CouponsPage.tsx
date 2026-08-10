import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { adminApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Loading, ErrorState, EmptyState, Badge, Modal, Field, Spinner, confirmAction } from '@/components/ui';
import type { Coupon, CouponType } from '@/services/types';

const blank = {
  code: '', type: 'PERCENTAGE' as CouponType, value: '10',
  minOrder: '', maxDiscount: '', usageLimit: '', perUserLimit: '', startsAt: '', expiresAt: '', isActive: true,
};

export function CouponsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: qk.coupons(), queryFn: adminApi.coupons });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Coupon | null>(null);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: qk.coupons() });

  const save = useMutation({
    mutationFn: () => {
      const data = {
        code: form.code.trim().toUpperCase(),
        type: form.type,
        value: Number(form.value),
        minOrder: form.minOrder ? Number(form.minOrder) : undefined,
        maxDiscount: form.maxDiscount ? Number(form.maxDiscount) : undefined,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : undefined,
        perUserLimit: form.perUserLimit ? Number(form.perUserLimit) : undefined,
        startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : undefined,
        expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : undefined,
        isActive: form.isActive,
      };
      return editing ? adminApi.updateCoupon(editing.id, data) : adminApi.createCoupon(data);
    },
    onSuccess: () => { invalidate(); setOpen(false); },
    onError: (e) => setError(e instanceof Error ? e.message : 'Save failed'),
  });

  const del = useMutation({ mutationFn: (id: string) => adminApi.deleteCoupon(id), onSuccess: invalidate });

  const startCreate = () => { setEditing(null); setForm(blank); setError(null); setOpen(true); };
  const startEdit = (c: Coupon) => {
    setEditing(c);
    setForm({
      code: c.code, type: c.type, value: String(c.value),
      minOrder: c.minOrder ?? '', maxDiscount: c.maxDiscount ?? '',
      usageLimit: c.usageLimit != null ? String(c.usageLimit) : '',
      perUserLimit: c.perUserLimit != null ? String(c.perUserLimit) : '',
      startsAt: c.startsAt ? c.startsAt.slice(0, 10) : '',
      expiresAt: c.expiresAt ? c.expiresAt.slice(0, 10) : '',
      isActive: c.isActive,
    });
    setError(null);
    setOpen(true);
  };

  const items = query.data ?? [];
  const label = (c: Coupon) => (c.type === 'PERCENTAGE' ? `${c.value}% off` : c.type === 'FIXED' ? `₹${c.value} off` : 'Free shipping');

  return (
    <div>
      <PageHeader title="Offers & coupons" subtitle="Create discount codes." action={<button onClick={startCreate} className="btn-primary"><Plus size={16} /> New coupon</button>} />

      {query.isLoading ? <Loading /> : query.error ? <ErrorState error={query.error} /> : !items.length ? (
        <EmptyState title="No coupons yet" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="bg-bg text-left text-muted">
              <tr>
                <th className="px-4 py-3 font-semibold">Code</th>
                <th className="px-4 py-3 font-semibold">Discount</th>
                <th className="px-4 py-3 font-semibold">Used</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.id} className="border-t border-line">
                  <td className="px-4 py-3 font-mono font-semibold text-ink">{c.code}</td>
                  <td className="px-4 py-3">{label(c)}</td>
                  <td className="px-4 py-3 text-muted">{c.usedCount ?? 0}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</td>
                  <td className="px-4 py-3"><Badge tone={c.isActive ? 'green' : 'neutral'}>{c.isActive ? 'Active' : 'Off'}</Badge></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => startEdit(c)} className="rounded-lg p-2 text-primary hover:bg-primary/10"><Pencil size={16} /></button>
                      <button onClick={() => confirmAction(`Delete coupon ${c.code}?`) && del.mutate(c.id)} className="rounded-lg p-2 text-danger hover:bg-danger/10"><Trash2 size={16} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit coupon' : 'New coupon'}
        footer={
          <>
            <button onClick={() => setOpen(false)} className="btn-outline">Cancel</button>
            <button onClick={() => (form.code ? save.mutate() : setError('Code is required'))} disabled={save.isPending} className="btn-primary">
              {save.isPending ? <Spinner /> : null} Save
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {error ? <ErrorState error={new Error(error)} /> : null}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Code"><input className="input font-mono uppercase" value={form.code} onChange={(e) => setForm((s) => ({ ...s, code: e.target.value }))} /></Field>
            <Field label="Type">
              <select className="input" value={form.type} onChange={(e) => setForm((s) => ({ ...s, type: e.target.value as CouponType }))}>
                <option value="PERCENTAGE">Percentage</option>
                <option value="FIXED">Fixed amount</option>
                <option value="FREE_SHIPPING">Free shipping</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Value"><input className="input" value={form.value} onChange={(e) => setForm((s) => ({ ...s, value: e.target.value }))} /></Field>
            <Field label="Min order (₹)"><input className="input" value={form.minOrder} onChange={(e) => setForm((s) => ({ ...s, minOrder: e.target.value }))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Max discount (₹)"><input className="input" value={form.maxDiscount} onChange={(e) => setForm((s) => ({ ...s, maxDiscount: e.target.value }))} /></Field>
            <Field label="Usage limit"><input className="input" value={form.usageLimit} onChange={(e) => setForm((s) => ({ ...s, usageLimit: e.target.value }))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Starts"><input type="date" className="input" value={form.startsAt} onChange={(e) => setForm((s) => ({ ...s, startsAt: e.target.value }))} /></Field>
            <Field label="Expires"><input type="date" className="input" value={form.expiresAt} onChange={(e) => setForm((s) => ({ ...s, expiresAt: e.target.value }))} /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((s) => ({ ...s, isActive: e.target.checked }))} />
            Active
          </label>
        </div>
      </Modal>
    </div>
  );
}

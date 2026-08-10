import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { adminApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Loading, ErrorState, EmptyState, Badge, Modal, Field, Spinner, confirmAction } from '@/components/ui';
import { ImageUploader, type UploadedImage } from '@/components/ImageUploader';
import type { Advertisement, AdLinkType } from '@/services/types';

const blank = {
  title: '', subtitle: '', linkType: 'none' as AdLinkType, linkTarget: '',
  ctaLabel: '', position: '0', isActive: true,
};

export function AdsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: qk.ads(), queryFn: adminApi.ads });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Advertisement | null>(null);
  const [form, setForm] = useState(blank);
  const [image, setImage] = useState<UploadedImage[]>([]);
  const [error, setError] = useState<string | null>(null);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: qk.ads() });

  const save = useMutation({
    mutationFn: () => {
      const data = {
        title: form.title,
        subtitle: form.subtitle || undefined,
        imageUrl: image[0]?.url ?? null,
        linkType: form.linkType,
        linkTarget: form.linkTarget || undefined,
        ctaLabel: form.ctaLabel || undefined,
        position: Number(form.position) || 0,
        isActive: form.isActive,
      };
      return editing ? adminApi.updateAd(editing.id, data) : adminApi.createAd(data);
    },
    onSuccess: () => { invalidate(); setOpen(false); },
    onError: (e) => setError(e instanceof Error ? e.message : 'Save failed'),
  });

  const del = useMutation({ mutationFn: (id: string) => adminApi.deleteAd(id), onSuccess: invalidate });

  const startCreate = () => { setEditing(null); setForm(blank); setImage([]); setError(null); setOpen(true); };
  const startEdit = (a: Advertisement) => {
    setEditing(a);
    setForm({
      title: a.title, subtitle: a.subtitle ?? '', linkType: a.linkType, linkTarget: a.linkTarget ?? '',
      ctaLabel: a.ctaLabel ?? '', position: String(a.position ?? 0), isActive: a.isActive,
    });
    setImage(a.imageUrl ? [{ url: a.imageUrl }] : []);
    setError(null);
    setOpen(true);
  };

  const items = query.data ?? [];

  return (
    <div>
      <PageHeader title="Advertisements" subtitle="Banners shown in the app." action={<button onClick={startCreate} className="btn-primary"><Plus size={16} /> New banner</button>} />

      {query.isLoading ? <Loading /> : query.error ? <ErrorState error={query.error} /> : !items.length ? (
        <EmptyState title="No advertisements yet" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((a) => (
            <div key={a.id} className="card">
              {a.imageUrl ? <img src={a.imageUrl} alt="" className="mb-3 h-32 w-full rounded-xl border border-line object-cover" /> : null}
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-ink">{a.title}</p>
                  {a.subtitle ? <p className="text-sm text-muted">{a.subtitle}</p> : null}
                  <div className="mt-2"><Badge tone={a.isActive ? 'green' : 'neutral'}>{a.isActive ? 'Live' : 'Hidden'}</Badge></div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => startEdit(a)} className="rounded-lg p-2 text-primary hover:bg-primary/10"><Pencil size={16} /></button>
                  <button onClick={() => confirmAction(`Delete "${a.title}"?`) && del.mutate(a.id)} className="rounded-lg p-2 text-danger hover:bg-danger/10"><Trash2 size={16} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit advertisement' : 'New advertisement'}
        footer={
          <>
            <button onClick={() => setOpen(false)} className="btn-outline">Cancel</button>
            <button onClick={() => (form.title ? save.mutate() : setError('Title is required'))} disabled={save.isPending} className="btn-primary">
              {save.isPending ? <Spinner /> : null} Save
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {error ? <ErrorState error={new Error(error)} /> : null}
          <Field label="Title"><input className="input" value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} /></Field>
          <Field label="Subtitle"><input className="input" value={form.subtitle} onChange={(e) => setForm((s) => ({ ...s, subtitle: e.target.value }))} /></Field>
          <div>
            <span className="label">Banner image</span>
            <ImageUploader value={image} onChange={setImage} max={1} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Link type">
              <select className="input" value={form.linkType} onChange={(e) => setForm((s) => ({ ...s, linkType: e.target.value as AdLinkType }))}>
                <option value="none">None</option>
                <option value="product">Product</option>
                <option value="category">Category</option>
                <option value="url">External URL</option>
              </select>
            </Field>
            <Field label="Link target (slug/URL)"><input className="input" value={form.linkTarget} onChange={(e) => setForm((s) => ({ ...s, linkTarget: e.target.value }))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Button label"><input className="input" value={form.ctaLabel} onChange={(e) => setForm((s) => ({ ...s, ctaLabel: e.target.value }))} /></Field>
            <Field label="Position"><input className="input" value={form.position} onChange={(e) => setForm((s) => ({ ...s, position: e.target.value }))} /></Field>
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

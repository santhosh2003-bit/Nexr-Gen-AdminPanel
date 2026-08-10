import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Upload } from 'lucide-react';
import { adminApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Loading, ErrorState, EmptyState, Badge, Modal, Field, Spinner, confirmAction } from '@/components/ui';
import { ImageUploader, type UploadedImage } from '@/components/ImageUploader';
import { BulkImportModal } from '@/components/BulkImportModal';
import { brandConfig } from '@/lib/bulkImport';
import type { Brand } from '@/services/types';

const blank = { name: '', description: '', isActive: true };

export function BrandsPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: qk.brands(), queryFn: adminApi.brands });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [form, setForm] = useState(blank);
  const [logo, setLogo] = useState<UploadedImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: qk.brands() });

  const save = useMutation({
    mutationFn: () => {
      const data = { name: form.name, description: form.description || undefined, logoUrl: logo[0]?.url ?? null, isActive: form.isActive };
      return editing ? adminApi.updateBrand(editing.id, data) : adminApi.createBrand(data);
    },
    onSuccess: () => { invalidate(); setOpen(false); },
    onError: (e) => setError(e instanceof Error ? e.message : 'Save failed'),
  });

  const del = useMutation({ mutationFn: (id: string) => adminApi.deleteBrand(id), onSuccess: invalidate });

  const startCreate = () => { setEditing(null); setForm(blank); setLogo([]); setError(null); setOpen(true); };
  const startEdit = (b: Brand) => {
    setEditing(b);
    setForm({ name: b.name, description: b.description ?? '', isActive: b.isActive ?? true });
    setLogo(b.logoUrl ? [{ url: b.logoUrl }] : []);
    setError(null);
    setOpen(true);
  };

  const items = query.data ?? [];

  return (
    <div>
      <PageHeader
        title="Brands"
        subtitle="Manage product brands."
        action={
          <div className="flex gap-2">
            <button onClick={() => setBulkOpen(true)} className="btn-outline"><Upload size={16} /> Bulk import</button>
            <button onClick={startCreate} className="btn-primary"><Plus size={16} /> New brand</button>
          </div>
        }
      />

      <BulkImportModal open={bulkOpen} onClose={() => setBulkOpen(false)} config={brandConfig} />

      {query.isLoading ? <Loading /> : query.error ? <ErrorState error={query.error} /> : !items.length ? (
        <EmptyState title="No brands yet" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((b) => (
            <div key={b.id} className="card flex items-center gap-3">
              <img src={b.logoUrl || 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2248%22 height=%2248%22/>'} alt="" className="h-12 w-12 rounded-xl border border-line object-contain bg-white" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{b.name}</p>
                <Badge tone={b.isActive ? 'green' : 'neutral'}>{b.isActive ? 'Active' : 'Hidden'}</Badge>
              </div>
              <div className="flex gap-1">
                <button onClick={() => startEdit(b)} className="rounded-lg p-2 text-primary hover:bg-primary/10"><Pencil size={16} /></button>
                <button onClick={() => confirmAction(`Delete "${b.name}"?`) && del.mutate(b.id)} className="rounded-lg p-2 text-danger hover:bg-danger/10"><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit brand' : 'New brand'}
        footer={
          <>
            <button onClick={() => setOpen(false)} className="btn-outline">Cancel</button>
            <button onClick={() => (form.name ? save.mutate() : setError('Name is required'))} disabled={save.isPending} className="btn-primary">
              {save.isPending ? <Spinner /> : null} Save
            </button>
          </>
        }
      >
        <div className="space-y-4">
          {error ? <ErrorState error={new Error(error)} /> : null}
          <Field label="Name"><input className="input" value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} /></Field>
          <Field label="Description"><textarea className="input min-h-20" value={form.description} onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))} /></Field>
          <div>
            <span className="label">Logo</span>
            <ImageUploader value={logo} onChange={setLogo} max={1} />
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

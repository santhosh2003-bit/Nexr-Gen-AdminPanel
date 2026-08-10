import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, Trash2, Upload } from 'lucide-react';
import { adminApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { PageHeader, Loading, ErrorState, EmptyState, Badge, Modal, Field, Spinner, confirmAction } from '@/components/ui';
import { ImageUploader, type UploadedImage } from '@/components/ImageUploader';
import { BulkImportModal } from '@/components/BulkImportModal';
import { categoryConfig } from '@/lib/bulkImport';
import type { Category } from '@/services/types';

const blank = { name: '', description: '', isActive: true, position: '0' };

export function CategoriesPage() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: qk.categories(), queryFn: adminApi.categories });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState(blank);
  const [image, setImage] = useState<UploadedImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: qk.categories() });

  const save = useMutation({
    mutationFn: () => {
      const data = {
        name: form.name,
        description: form.description || undefined,
        imageUrl: image[0]?.url ?? null,
        isActive: form.isActive,
        position: Number(form.position) || 0,
      };
      return editing ? adminApi.updateCategory(editing.id, data) : adminApi.createCategory(data);
    },
    onSuccess: () => { invalidate(); setOpen(false); },
    onError: (e) => setError(e instanceof Error ? e.message : 'Save failed'),
  });

  const del = useMutation({
    mutationFn: (id: string) => adminApi.deleteCategory(id),
    onSuccess: invalidate,
  });

  const startCreate = () => { setEditing(null); setForm(blank); setImage([]); setError(null); setOpen(true); };
  const startEdit = (c: Category) => {
    setEditing(c);
    setForm({ name: c.name, description: c.description ?? '', isActive: c.isActive ?? true, position: String(c.position ?? 0) });
    setImage(c.imageUrl ? [{ url: c.imageUrl }] : []);
    setError(null);
    setOpen(true);
  };

  const items = query.data ?? [];

  return (
    <div>
      <PageHeader
        title="Categories"
        subtitle="Organise your catalog."
        action={
          <div className="flex gap-2">
            <button onClick={() => setBulkOpen(true)} className="btn-outline"><Upload size={16} /> Bulk import</button>
            <button onClick={startCreate} className="btn-primary"><Plus size={16} /> New category</button>
          </div>
        }
      />

      <BulkImportModal open={bulkOpen} onClose={() => setBulkOpen(false)} config={categoryConfig} />

      {query.isLoading ? <Loading /> : query.error ? <ErrorState error={query.error} /> : !items.length ? (
        <EmptyState title="No categories yet" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => (
            <div key={c.id} className="card flex items-center gap-3">
              <img src={c.imageUrl || 'data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2248%22 height=%2248%22/>'} alt="" className="h-12 w-12 rounded-xl border border-line object-cover" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-ink">{c.name}</p>
                <Badge tone={c.isActive ? 'green' : 'neutral'}>{c.isActive ? 'Active' : 'Hidden'}</Badge>
              </div>
              <div className="flex gap-1">
                <button onClick={() => startEdit(c)} className="rounded-lg p-2 text-primary hover:bg-primary/10"><Pencil size={16} /></button>
                <button onClick={() => confirmAction(`Delete "${c.name}"?`) && del.mutate(c.id)} className="rounded-lg p-2 text-danger hover:bg-danger/10"><Trash2 size={16} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Edit category' : 'New category'}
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
            <span className="label">Image</span>
            <ImageUploader value={image} onChange={setImage} max={1} />
          </div>
          <div className="flex gap-4">
            <Field label="Position"><input className="input" value={form.position} onChange={(e) => setForm((s) => ({ ...s, position: e.target.value }))} /></Field>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm((s) => ({ ...s, isActive: e.target.checked }))} />
              Active
            </label>
          </div>
        </div>
      </Modal>
    </div>
  );
}

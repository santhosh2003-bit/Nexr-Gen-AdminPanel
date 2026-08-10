import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download, Upload, CheckCircle2, XCircle, FileSpreadsheet, Copy, Check, ImagePlus, Plus,
} from 'lucide-react';
import { adminApi, publicApi } from '@/services/api';
import { qk } from '@/lib/queryKeys';
import { Modal, Badge, Spinner, ErrorState } from '@/components/ui';
import { downloadTemplate, parseFile, buildPreview, type PreviewRow, type BulkConfig } from '@/lib/bulkImport';

interface ImportResult { line: number; label: string; ok: boolean; message?: string }

export function BulkImportModal({ open, onClose, config }: { open: boolean; onClose: () => void; config: BulkConfig }) {
  const queryClient = useQueryClient();
  const needsRefs = config.fields.some((f) => f.type === 'ref');
  const categories = useQuery({ queryKey: qk.categories(), queryFn: publicApi.categories, enabled: open && needsRefs });
  const brands = useQuery({ queryKey: qk.brands(), queryFn: publicApi.brands, enabled: open && needsRefs });
  const refData = { categories: categories.data ?? [], brands: brands.data ?? [] };
  const refsReady = !needsRefs || (!!categories.data && !!brands.data);

  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);

  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [results, setResults] = useState<ImportResult[] | null>(null);

  // Image helper — one upload block per product, so URLs stay grouped and each
  // product gets its own ready-to-paste "| joined" string.
  const [groups, setGroups] = useState<{ id: number; urls: string[] }[]>([{ id: 1, urls: [] }]);
  const [uploadingId, setUploadingId] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const nextGroupId = useRef(2);
  const targetGroup = useRef<number | null>(null);

  const validRows = rows.filter((r) => r.ok);
  const errorRows = rows.filter((r) => !r.ok);
  const previewFields = config.fields.filter((f) => !f.hideInPreview);
  const hasImages = config.fields.some((f) => f.type === 'images');

  const resetAll = () => {
    setFileName(''); setRows([]); setParseError(null); setResults(null);
    setGroups([{ id: 1, urls: [] }]); nextGroupId.current = 2; setCopied(null);
  };
  const close = () => { if (!importing) { resetAll(); onClose(); } };

  const handleDownload = async () => {
    if (!refsReady) return;
    await downloadTemplate(config, refData);
  };

  const handleFile = async (file?: File) => {
    if (!file) return;
    setParseError(null); setResults(null); setFileName(file.name);
    try {
      const matrix = await parseFile(file, config.sheetName);
      const preview = buildPreview(config, matrix, refData);
      if (!preview.length) setParseError('No data rows found. Fill the template and try again.');
      setRows(preview);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Could not read the file');
      setRows([]);
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  // Image helper — upload files to Cloudinary into a specific product block.
  const pickForGroup = (id: number) => {
    targetGroup.current = id;
    imgRef.current?.click();
  };

  const handleImages = async (files: FileList | null) => {
    const gid = targetGroup.current;
    if (!files?.length || gid == null) return;
    setUploadingId(gid);
    try {
      const urls: string[] = [];
      for (const f of Array.from(files)) {
        const res = await adminApi.uploadImage(f);
        urls.push(res.url);
      }
      setGroups((gs) => gs.map((g) => (g.id === gid ? { ...g, urls: [...g.urls, ...urls] } : g)));
    } catch {
      /* keep simple */
    } finally {
      setUploadingId(null);
      targetGroup.current = null;
      if (imgRef.current) imgRef.current.value = '';
    }
  };

  const addGroup = () => setGroups((gs) => [...gs, { id: nextGroupId.current++, urls: [] }]);
  const removeGroup = (id: number) => setGroups((gs) => (gs.length > 1 ? gs.filter((g) => g.id !== id) : gs));

  const copy = async (text: string, key: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied((c) => (c === key ? null : c)), 1500);
  };

  // One backend call stores every valid row (data + images). Results are mapped
  // back to their spreadsheet rows by index.
  const runImport = async () => {
    setImporting(true);
    try {
      const payloads = validRows.map((r) => r.payload!);
      const res = await config.bulkCreate(payloads);
      setResults(
        res.results.map((rr) => ({
          line: validRows[rr.index]?.line ?? rr.index + 1,
          label: validRows[rr.index]?.label ?? '',
          ok: rr.ok,
          message: rr.error,
        })),
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Import failed';
      setResults(validRows.map((r) => ({ line: r.line, label: r.label, ok: false, message })));
    } finally {
      setImporting(false);
      queryClient.invalidateQueries({ queryKey: [`${config.entity}s`] });
      queryClient.invalidateQueries({ queryKey: qk.categories() });
      queryClient.invalidateQueries({ queryKey: qk.brands() });
    }
  };

  const created = results?.filter((r) => r.ok).length ?? 0;
  const failed = results?.filter((r) => !r.ok) ?? [];

  const imageSepNote = hasImages ? "the sheet's Image URLs column (separate multiple with |)" : 'the Image URL / Logo URL column';

  const cellDisplay = (row: PreviewRow, key: string, type: string) => {
    if (type === 'images') return `${row.images.length}${row.droppedImages ? ` (+${row.droppedImages}✗)` : ''}`;
    const v = row.values[key] ?? '';
    if (type === 'image') return v ? '✓' : '—';
    return v || '—';
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={config.title}
      wide
      footer={
        <>
          <button onClick={close} className="btn-outline" disabled={importing}>Close</button>
          <button onClick={runImport} disabled={!validRows.length || importing} className="btn-primary">
            {importing ? <><Spinner /> Importing…</> : <>Import {validRows.length} {config.entity === 'category' ? 'categories' : `${config.entity}s`}</>}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <section>
          <p className="mb-1 text-sm font-semibold text-ink">1 · Download the template</p>
          <p className="mb-2 text-sm text-muted">Excel file with dropdowns filled from your live data.</p>
          <button onClick={handleDownload} disabled={!refsReady} className="btn-outline">
            <Download size={16} /> Download .xlsx template
          </button>
        </section>

        <section className="rounded-xl border border-line bg-bg p-3">
          <p className="mb-1 text-sm font-semibold text-ink">Need image links? Upload here to get URLs</p>
          <p className="mb-3 text-xs text-muted">
            Upload each product's photos in its own block to get a ready-to-paste URL string, then paste it into {imageSepNote}. Or paste your own URLs directly — both work.
          </p>
          <input ref={imgRef} type="file" accept="image/*" multiple hidden onChange={(e) => handleImages(e.target.files)} />

          <div className="space-y-3">
            {groups.map((g, idx) => (
              <div key={g.id} className="rounded-lg border border-line bg-white p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-ink">Product {idx + 1} images</span>
                  <div className="flex items-center gap-3">
                    {g.urls.length ? (
                      <button onClick={() => copy(g.urls.join(' | '), `all-${g.id}`)} className="text-xs font-semibold text-primary">
                        {copied === `all-${g.id}` ? <><Check size={12} className="inline" /> copied</> : 'Copy all (| joined)'}
                      </button>
                    ) : null}
                    {groups.length > 1 ? (
                      <button onClick={() => removeGroup(g.id)} className="text-xs text-danger">remove</button>
                    ) : null}
                  </div>
                </div>
                <button onClick={() => pickForGroup(g.id)} disabled={uploadingId === g.id} className="btn-outline !py-1.5">
                  {uploadingId === g.id ? <Spinner /> : <ImagePlus size={16} />} Upload images
                </button>
                {g.urls.length ? (
                  <div className="mt-2 space-y-1">
                    {g.urls.map((u) => (
                      <div key={u} className="flex items-center gap-2 rounded-lg border border-line px-2 py-1">
                        <img src={u} alt="" className="h-8 w-8 rounded object-cover" />
                        <span className="flex-1 truncate text-xs text-muted">{u}</span>
                        <button onClick={() => copy(u, u)} className="rounded p-1 text-primary hover:bg-primary/10">
                          {copied === u ? <Check size={14} /> : <Copy size={14} />}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          <button onClick={addGroup} className="mt-3 flex items-center gap-1 text-sm font-semibold text-primary">
            <Plus size={16} /> Add another product
          </button>
        </section>

        <section>
          <p className="mb-1 text-sm font-semibold text-ink">2 · Upload your filled file</p>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => fileRef.current?.click()} className="btn-primary">
              <Upload size={16} /> Choose file (.xlsx / .csv)
            </button>
            <input ref={fileRef} type="file" accept=".xlsx,.csv" hidden onChange={(e) => handleFile(e.target.files?.[0])} />
            {fileName ? (
              <span className="flex items-center gap-2 text-sm text-muted">
                <FileSpreadsheet size={16} /> {fileName}
                <button onClick={resetAll} className="text-danger underline">clear</button>
              </span>
            ) : null}
          </div>
        </section>

        {parseError ? <ErrorState error={new Error(parseError)} /> : null}

        {rows.length ? (
          <section>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-ink">3 · Preview</p>
              <Badge tone="green">{validRows.length} ready</Badge>
              {errorRows.length ? <Badge tone="red">{errorRows.length} with errors</Badge> : null}
              <span className="text-xs text-muted">Nothing is saved until you click “Import”. Error rows are skipped.</span>
            </div>
            <div className="max-h-72 overflow-auto rounded-xl border border-line">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-bg text-left text-muted">
                  <tr>
                    <th className="px-2 py-2 font-semibold">Row</th>
                    <th className="px-2 py-2 font-semibold" />
                    {previewFields.map((f) => (
                      <th key={f.key} className="px-2 py-2 font-semibold">{f.header.replace('*', '')}</th>
                    ))}
                    <th className="px-2 py-2 font-semibold">Issues</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.line} className={`border-t border-line ${r.ok ? '' : 'bg-danger/5'}`}>
                      <td className="px-2 py-1.5 text-muted">{r.line}</td>
                      <td className="px-2 py-1.5">{r.ok ? <CheckCircle2 size={16} className="text-success" /> : <XCircle size={16} className="text-danger" />}</td>
                      {previewFields.map((f) => (
                        <td key={f.key} className="max-w-[160px] truncate px-2 py-1.5">{cellDisplay(r, f.key, f.type)}</td>
                      ))}
                      <td className="px-2 py-1.5 text-danger">{r.errors.join('; ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {results ? (
          <section className="rounded-xl border border-line bg-bg p-3">
            <p className="text-sm font-bold text-ink">Import finished</p>
            <p className="mt-1 text-sm">
              <span className="font-semibold text-success">{created} created</span>
              {failed.length ? <span className="font-semibold text-danger"> · {failed.length} failed</span> : null}
            </p>
            {failed.length ? (
              <ul className="mt-2 space-y-0.5 text-xs">
                {failed.map((f) => <li key={f.line} className="text-danger">Row {f.line} ({f.label}): {f.message}</li>)}
              </ul>
            ) : null}
          </section>
        ) : null}
      </div>
    </Modal>
  );
}

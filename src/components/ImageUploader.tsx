import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { adminApi } from '@/services/api';
import { Spinner } from './ui';

export interface UploadedImage {
  url: string;
  publicId?: string | null;
}

interface Props {
  value: UploadedImage[];
  onChange: (images: UploadedImage[]) => void;
  max?: number;
  /** Called before a tile is removed (persist server-side deletion). Throws → tile kept. */
  onRemove?: (image: UploadedImage) => void | Promise<void>;
}

/** Pick image files from disk, upload to Cloudinary via /uploads, track url + publicId. */
export function ImageUploader({ value, onChange, max = 6, onRemove }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const atMax = value.length >= max;

  const handleFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setBusy(true);
    setError(null);
    try {
      const remaining = Math.max(0, max - value.length);
      const chosen = Array.from(files).slice(0, remaining);
      const uploaded: UploadedImage[] = [];
      for (const file of chosen) {
        const res = await adminApi.uploadImage(file);
        uploaded.push({ url: res.url, publicId: res.publicId });
      }
      onChange([...value, ...uploaded]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const remove = async (img: UploadedImage) => {
    setBusy(true);
    try {
      await onRemove?.(img);
      onChange(value.filter((i) => i.url !== img.url));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy || atMax}
          className="btn-outline"
        >
          {busy ? <Spinner /> : <ImagePlus size={16} />} Upload image
        </button>
        {busy ? <span className="text-sm text-muted">Uploading…</span> : null}
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple={max > 1}
          hidden
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {error ? <p className="mb-2 text-sm text-danger">{error}</p> : null}

      {value.length ? (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {value.map((img, index) => (
            <div key={img.url} className="group relative overflow-hidden rounded-xl border border-line bg-bg">
              <img src={img.url} alt="" className="h-28 w-full object-cover" />
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-[11px] text-muted">{index === 0 ? 'Cover' : `#${index + 1}`}</span>
                <button
                  type="button"
                  onClick={() => remove(img)}
                  disabled={busy}
                  className="rounded p-1 text-danger hover:bg-danger/10"
                  aria-label="Remove image"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted">{atMax ? '' : 'No images yet — upload from your computer.'}</p>
      )}
    </div>
  );
}

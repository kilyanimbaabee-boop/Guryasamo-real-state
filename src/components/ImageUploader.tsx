import { Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { resolveAssetUrl } from '../lib/assets.ts';

interface ImageUploaderProps {
  label: string;
  value?: string;
  multiple?: boolean;
  onUploaded: (url: string) => void;
  onRemove?: () => void;
  helperText?: string;
}

export function ImageUploader({
  label,
  value,
  multiple = false,
  onUploaded,
  onRemove,
  helperText,
}: ImageUploaderProps) {
  const { apiFetch } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError('');
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        const form = new FormData();
        form.append('image', file);
        const res = await apiFetch('/api/uploads', {
          method: 'POST',
          body: form,
        });
        const data = (await res.json()) as { url?: string; error?: string };
        if (!res.ok || !data.url) {
          throw new Error(data.error || 'Upload failed.');
        }
        onUploaded(data.url);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-slate-800">{label}</label>
        {value && onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove
          </button>
        )}
      </div>

      <div className="flex items-center gap-3">
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/svg+xml,image/x-icon"
          multiple={multiple}
          onChange={(e) => handleFiles(e.target.files)}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-50 min-h-[40px]"
        >
          <Upload className="w-4 h-4" />
          {uploading ? 'Uploading...' : value ? 'Replace Image' : 'Upload Image'}
        </button>

        {value && (
          <img
            src={resolveAssetUrl(value)}
            alt={label}
            referrerPolicy="no-referrer"
            className="h-12 w-16 object-cover rounded border border-slate-200 bg-slate-50"
          />
        )}
      </div>

      {helperText && <p className="text-xs text-slate-500">{helperText}</p>}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

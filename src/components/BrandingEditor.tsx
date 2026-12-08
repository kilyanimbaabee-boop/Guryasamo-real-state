import { Check } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useBranding } from '../context/BrandingContext.tsx';
import type { BrandingConfig } from '../types.ts';
import { ImageUploader } from './ImageUploader.tsx';

export function BrandingEditor() {
  const { branding, applyLocalSettings } = useBranding();
  const { apiFetch } = useAuth();
  const [form, setForm] = useState<BrandingConfig>(branding);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    setError('');
    try {
      const res = await apiFetch('/api/admin/settings/branding', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        throw new Error(d.error || 'Failed to save branding settings.');
      }
      applyLocalSettings('branding', form);
      setStatusMsg('Branding settings saved and applied across the entire platform.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-display font-bold text-slate-950">Logo & Brand Identity</h2>
        <p className="text-sm text-slate-600">
          Customize your system name, logo, favicon, tagline, footer copy, and brand colors. Changes apply globally across navigation, login, dashboards, and footer.
        </p>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <ImageUploader
            label="System Logo"
            value={form.logoUrl}
            onUploaded={(url) => setForm((f) => ({ ...f, logoUrl: url }))}
            onRemove={() => setForm((f) => ({ ...f, logoUrl: '' }))}
            helperText="PNG, SVG, JPG, or WebP. Recommended square or horizontal emblem."
          />

          <ImageUploader
            label="Browser Favicon"
            value={form.faviconUrl}
            onUploaded={(url) => setForm((f) => ({ ...f, faviconUrl: url }))}
            onRemove={() => setForm((f) => ({ ...f, faviconUrl: '' }))}
            helperText="ICO, PNG, or SVG icon displayed in browser tabs."
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800">System Name</label>
            <input
              type="text"
              required
              maxLength={80}
              value={form.systemName}
              onChange={(e) => setForm((f) => ({ ...f, systemName: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800">Tagline</label>
            <input
              type="text"
              required
              maxLength={160}
              value={form.tagline}
              onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800">Primary Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.primaryColor}
                onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                className="h-10 w-12 rounded border border-slate-300 cursor-pointer"
              />
              <input
                type="text"
                value={form.primaryColor}
                onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                className="flex-1 px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800">Secondary Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.secondaryColor}
                onChange={(e) => setForm((f) => ({ ...f, secondaryColor: e.target.value }))}
                className="h-10 w-12 rounded border border-slate-300 cursor-pointer"
              />
              <input
                type="text"
                value={form.secondaryColor}
                onChange={(e) => setForm((f) => ({ ...f, secondaryColor: e.target.value }))}
                className="flex-1 px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800">Background Color</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={form.backgroundColor}
                onChange={(e) => setForm((f) => ({ ...f, backgroundColor: e.target.value }))}
                className="h-10 w-12 rounded border border-slate-300 cursor-pointer"
              />
              <input
                type="text"
                value={form.backgroundColor}
                onChange={(e) => setForm((f) => ({ ...f, backgroundColor: e.target.value }))}
                className="flex-1 px-3 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-800">Website Footer Text</label>
          <textarea
            rows={3}
            maxLength={300}
            value={form.footerText}
            onChange={(e) => setForm((f) => ({ ...f, footerText: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-6 py-2.5 text-sm font-semibold text-white rounded-lg min-h-[44px] disabled:opacity-50"
        style={{ backgroundColor: form.primaryColor || '#102A43' }}
      >
        {saving ? 'Saving...' : 'Save Branding Settings'}
      </button>
    </form>
  );
}

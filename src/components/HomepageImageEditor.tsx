import { ArrowDown, ArrowUp, Check, Star, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useBranding } from '../context/BrandingContext.tsx';
import { resolveAssetUrl } from '../lib/assets.ts';
import type { HomepageConfig } from '../types.ts';
import { ImageUploader } from './ImageUploader.tsx';

export function HomepageImageEditor() {
  const { homepage, branding, applyLocalSettings } = useBranding();
  const { apiFetch } = useAuth();
  const [form, setForm] = useState<HomepageConfig>(homepage);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const addHeroImage = (url: string) => {
    setForm((prev) => ({
      ...prev,
      heroImages: [
        ...prev.heroImages,
        { id: `hero-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, url, caption: '' },
      ],
    }));
  };

  const replaceHeroImage = (idx: number, url: string) => {
    setForm((prev) => {
      const next = [...prev.heroImages];
      next[idx] = { ...next[idx], url };
      return { ...prev, heroImages: next };
    });
  };

  const removeHeroImage = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      heroImages: prev.heroImages.filter((_, i) => i !== idx),
    }));
  };

  const moveSlide = (idx: number, direction: -1 | 1) => {
    setForm((prev) => {
      const target = idx + direction;
      if (target < 0 || target >= prev.heroImages.length) return prev;
      const next = [...prev.heroImages];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return { ...prev, heroImages: next };
    });
  };

  const makePrimary = (idx: number) => {
    setForm((prev) => {
      const next = [...prev.heroImages];
      const [item] = next.splice(idx, 1);
      next.unshift(item);
      return { ...prev, heroImages: next };
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg('');
    setError('');
    try {
      const res = await apiFetch('/api/admin/settings/homepage', {
        method: 'PUT',
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const d = (await res.json()) as { error?: string };
        throw new Error(d.error || 'Failed to save homepage settings.');
      }
      applyLocalSettings('homepage', form);
      setStatusMsg('Homepage hero imagery and settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-xl font-display font-bold text-slate-950">Homepage Hero & Carousel Settings</h2>
        <p className="text-sm text-slate-600">
          Upload, replace, reorder, or remove hero images, set the lead slide, and customize homepage copy and call-to-action routing.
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
        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-800">Homepage Headline</label>
          <input
            type="text"
            required
            value={form.headline}
            onChange={(e) => setForm((f) => ({ ...f, headline: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="space-y-1.5">
          <label className="block text-sm font-medium text-slate-800">Homepage Subtitle</label>
          <textarea
            rows={2}
            required
            value={form.subtitle}
            onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800">Hero Button Text</label>
            <input
              type="text"
              required
              value={form.ctaText}
              onChange={(e) => setForm((f) => ({ ...f, ctaText: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-slate-800">Hero Button Destination</label>
            <select
              value={form.ctaDestination}
              onChange={(e) => setForm((f) => ({ ...f, ctaDestination: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="/properties">All Properties (/properties)</option>
              <option value="/buy">Buy Property (/buy)</option>
              <option value="/rent">Rent Property (/rent)</option>
              <option value="/agents">Licensed Agents (/agents)</option>
              <option value="/contact">Contact Us (/contact)</option>
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Hero Slider Images ({form.heroImages.length})</h3>
              <p className="text-xs text-slate-500">Slide #1 appears first when visitors load the homepage.</p>
            </div>
            <ImageUploader
              label=""
              multiple
              onUploaded={addHeroImage}
            />
          </div>

          {form.heroImages.length === 0 ? (
            <div className="p-6 border border-dashed border-slate-300 rounded-lg text-center text-sm text-slate-500">
              No hero images configured. Upload one or more wide architectural images above.
            </div>
          ) : (
            <div className="space-y-3">
              {form.heroImages.map((slide, idx) => (
                <div
                  key={slide.id}
                  className="flex flex-col sm:flex-row items-start sm:items-center gap-4 p-4 border border-slate-200 rounded-lg bg-slate-50/50"
                >
                  <img
                    src={resolveAssetUrl(slide.url)}
                    alt={slide.caption || `Hero slide ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full sm:w-36 aspect-[16/9] object-cover rounded border border-slate-200 bg-slate-100 shrink-0"
                  />
                  <div className="flex-1 w-full space-y-2">
                    <div className="text-xs font-medium text-slate-500">
                      Slide {idx + 1} {idx === 0 ? '· Primary First Slide' : ''}
                    </div>
                    <input
                      type="text"
                      value={slide.caption}
                      onChange={(e) => {
                        const val = e.target.value;
                        setForm((prev) => {
                          const next = [...prev.heroImages];
                          next[idx] = { ...next[idx], caption: val };
                          return { ...prev, heroImages: next };
                        });
                      }}
                      placeholder="Optional slide caption (e.g., Lido Coastal Villa — Mogadishu)"
                      className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded bg-white"
                    />
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <ImageUploader
                        label=""
                        onUploaded={(url) => replaceHeroImage(idx, url)}
                      />
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => makePrimary(idx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium border border-slate-300 rounded bg-white text-slate-700 hover:bg-slate-50"
                        >
                          <Star className="w-3.5 h-3.5" />
                          Make First
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSlide(idx, -1)}
                        className="p-1.5 border border-slate-300 rounded bg-white text-slate-700 disabled:opacity-40"
                        aria-label="Move slide up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === form.heroImages.length - 1}
                        onClick={() => moveSlide(idx, 1)}
                        className="p-1.5 border border-slate-300 rounded bg-white text-slate-700 disabled:opacity-40"
                        aria-label="Move slide down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeHeroImage(idx)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 border border-red-200 rounded bg-white hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-2 border-t border-slate-200 space-y-2">
          <h3 className="text-sm font-semibold text-slate-900">Homepage Sections</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm text-slate-700">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.sections.showFeatured}
                onChange={(e) =>
                  setForm((f) => ({ ...f, sections: { ...f.sections, showFeatured: e.target.checked } }))
                }
              />
              Featured Listings
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.sections.showCategories}
                onChange={(e) =>
                  setForm((f) => ({ ...f, sections: { ...f.sections, showCategories: e.target.checked } }))
                }
              />
              Categories
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.sections.showCities}
                onChange={(e) =>
                  setForm((f) => ({ ...f, sections: { ...f.sections, showCities: e.target.checked } }))
                }
              />
              Somali Cities
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.sections.showAgents}
                onChange={(e) =>
                  setForm((f) => ({ ...f, sections: { ...f.sections, showAgents: e.target.checked } }))
                }
              />
              Advisors
            </label>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="px-6 py-2.5 text-sm font-semibold text-white rounded-lg min-h-[44px] disabled:opacity-50"
        style={{ backgroundColor: branding.primaryColor || '#102A43' }}
      >
        {saving ? 'Saving...' : 'Save Homepage Settings'}
      </button>
    </form>
  );
}

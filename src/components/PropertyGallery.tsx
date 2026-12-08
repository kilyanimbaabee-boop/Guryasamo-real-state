import { Building2, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { resolveAssetUrl } from '../lib/assets.ts';

interface PropertyGalleryProps {
  images: string[];
  title: string;
}

export function PropertyGallery({ images, title }: PropertyGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [failedIndices, setFailedIndices] = useState<Record<number, boolean>>({});

  const validImages = images.length > 0 ? images.map(resolveAssetUrl) : [''];
  const currentUrl = validImages[activeIndex] || '';

  const prev = () => setActiveIndex((i) => (i - 1 + validImages.length) % validImages.length);
  const next = () => setActiveIndex((i) => (i + 1) % validImages.length);

  return (
    <div className="space-y-3">
      <div className="relative aspect-[16/10] bg-slate-100 rounded-xl overflow-hidden border border-slate-200">
        {currentUrl && !failedIndices[activeIndex] ? (
          <img
            src={currentUrl}
            alt={`${title} — view ${activeIndex + 1}`}
            referrerPolicy="no-referrer"
            onError={() => setFailedIndices((prevMap) => ({ ...prevMap, [activeIndex]: true }))}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-slate-400">
            <Building2 className="w-12 h-12 mb-2" />
            <span className="text-sm text-slate-500">{title}</span>
          </div>
        )}

        {validImages.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous image"
              onClick={prev}
              className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-white/90 text-slate-900 flex items-center justify-center hover:bg-white transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Next image"
              onClick={next}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg bg-white/90 text-slate-900 flex items-center justify-center hover:bg-white transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <div className="absolute bottom-3 right-3 px-3 py-1 rounded bg-slate-950/75 text-white text-xs font-mono-num">
              {activeIndex + 1} / {validImages.length}
            </div>
          </>
        )}
      </div>

      {validImages.length > 1 && (
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2.5">
          {validImages.map((img, idx) => (
            <button
              key={`${img}-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-opacity ${
                idx === activeIndex ? 'border-slate-900 opacity-100' : 'border-transparent opacity-65 hover:opacity-100'
              }`}
            >
              {img && !failedIndices[idx] ? (
                <img
                  src={img}
                  alt={`${title} thumbnail ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-slate-100 flex items-center justify-center text-slate-400">
                  <Building2 className="w-4 h-4" />
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

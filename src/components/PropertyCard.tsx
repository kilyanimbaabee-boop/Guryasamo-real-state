import { Bookmark, Building2 } from 'lucide-react';
import { useState } from 'react';
import { useBranding } from '../context/BrandingContext.tsx';
import { t } from '../i18n.ts';
import { resolveAssetUrl } from '../lib/assets.ts';
import { navigateTo } from '../lib/router.ts';
import type { Property } from '../types.ts';

interface PropertyCardProps {
  property: Property;
  saved?: boolean;
  onToggleSave?: (propertyId: string) => void;
}

export function PropertyCard({ property, saved = false, onToggleSave }: PropertyCardProps) {
  const { branding, language } = useBranding();
  const [imgError, setImgError] = useState(false);

  const coverImage = resolveAssetUrl(property.images[0]);
  const formattedPrice = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: property.currency === 'SOS' ? 'SOS' : 'USD',
    maximumFractionDigits: 0,
  }).format(property.price);

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden transition-colors hover:border-slate-300 flex flex-col">
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        {coverImage && !imgError ? (
          <img
            src={coverImage}
            alt={property.title}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center bg-slate-100 text-slate-400 p-4 text-center">
            <Building2 className="w-8 h-8 mb-2" />
            <span className="text-xs font-medium text-slate-500">{property.title}</span>
          </div>
        )}

        {onToggleSave && (
          <button
            type="button"
            aria-label={saved ? 'Remove from saved properties' : 'Save property'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave(property.id);
            }}
            className={`absolute top-3 right-3 w-10 h-10 rounded-lg flex items-center justify-center transition-colors ${
              saved
                ? 'bg-slate-900 text-amber-300'
                : 'bg-white/95 text-slate-700 hover:bg-white'
            }`}
          >
            <Bookmark className="w-4 h-4" fill={saved ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span>{property.category}</span>
            <span aria-hidden="true">·</span>
            <span>{property.listingType === 'Sale' ? t(language, 'forSale') : t(language, 'forRent')}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{property.propertyCode}</span>
          </div>

          <h3 className="text-lg font-display font-semibold text-slate-900 leading-snug line-clamp-2">
            {property.title}
          </h3>

          <p className="text-sm text-slate-600">
            {property.district}, {property.city}
          </p>
        </div>

        <div className="pt-4 border-t border-slate-100 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div className="text-xl font-display font-bold text-slate-950 font-mono-num">
              {formattedPrice}
              {property.listingType === 'Rent' && (
                <span className="text-xs font-normal text-slate-500 ml-1">
                  {t(language, 'perMonth')}
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 font-mono-num">
              {property.bedrooms > 0 ? `${property.bedrooms} Bd · ` : ''}
              {property.bathrooms > 0 ? `${property.bathrooms} Ba · ` : ''}
              {property.sizeSqm > 0 ? `${property.sizeSqm} m²` : ''}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigateTo(`/properties/${property.id}`)}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white rounded-lg transition-opacity hover:opacity-90"
            style={{ backgroundColor: branding.primaryColor || '#102A43' }}
          >
            {t(language, 'viewDetails')}
          </button>
        </div>
      </div>
    </article>
  );
}

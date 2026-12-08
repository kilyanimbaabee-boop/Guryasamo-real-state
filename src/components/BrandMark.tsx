import { useState } from 'react';
import { useBranding } from '../context/BrandingContext.tsx';
import { resolveAssetUrl } from '../lib/assets.ts';

interface BrandMarkProps {
  inverted?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandMark({ inverted = false, size = 'md' }: BrandMarkProps) {
  const { branding } = useBranding();
  const [imgError, setImgError] = useState(false);

  const iconSize = size === 'sm' ? 'h-7 w-7' : size === 'lg' ? 'h-10 w-10' : 'h-8 w-8';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0">
      {branding.logoUrl && !imgError ? (
        <img
          src={resolveAssetUrl(branding.logoUrl)}
          alt={branding.systemName}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className={`${iconSize} object-contain rounded`}
        />
      ) : (
        <svg
          viewBox="0 0 36 36"
          fill="none"
          aria-hidden="true"
          className={`${iconSize} shrink-0`}
        >
          <rect
            width="36"
            height="36"
            rx="8"
            fill={inverted ? '#FFFFFF' : branding.primaryColor || '#102A43'}
          />
          <path
            d="M8 25V15.5L18 8.5L28 15.5V25H21.5V19H14.5V25H8Z"
            fill={inverted ? branding.primaryColor || '#102A43' : '#FFFFFF'}
          />
          <rect
            x="15.5"
            y="20.5"
            width="5"
            height="4.5"
            fill={branding.secondaryColor || '#D4AF37'}
          />
        </svg>
      )}
      <span
        className={`${textSize} font-display font-bold tracking-tight whitespace-nowrap shrink-0 ${
          inverted ? 'text-white' : 'text-slate-900'
        }`}
      >
        {branding.systemName}
      </span>
    </span>
  );
}

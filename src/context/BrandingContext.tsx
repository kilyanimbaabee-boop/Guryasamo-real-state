import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/apiClient.ts';
import { resolveAssetUrl } from '../lib/assets.ts';
import type { BrandingConfig, GeneralConfig, HomepageConfig } from '../types.ts';
import type { Lang } from '../i18n.ts';

const DEFAULT_BRANDING: BrandingConfig = {
  systemName: 'GURYASAMO',
  tagline: 'Find Your Dream Property.',
  primaryColor: '#102A43',
  secondaryColor: '#D4AF37',
  backgroundColor: '#FFFFFF',
  footerText: 'GURYASAMO Real Estate Management System — Connecting property owners, agents, buyers, and investors across Somalia.',
  logoUrl: '',
  faviconUrl: '',
};

const DEFAULT_HOMEPAGE: HomepageConfig = {
  headline: 'Find Your Dream Property Across Somalia',
  subtitle: 'Verified residential villas, modern apartments, commercial plazas, and titled land parcels across Mogadishu, Hargeisa, Garowe, Bosaso, and Kismayo.',
  ctaText: 'Explore Properties',
  ctaDestination: '/properties',
  heroImages: [
    {
      id: 'hero-1',
      url: '/src/assets/images/hero_mogadishu_villa_1796713209006.jpg',
      caption: 'Coastal Limestone Villa — Abdiaziz, Mogadishu',
    },
    {
      id: 'hero-2',
      url: '/src/assets/images/hero_hargeisa_estate_1796713208969.jpg',
      caption: 'Jigjiga Yar Executive Residence — Hargeisa',
    },
  ],
  featuredPropertyIds: [],
  sections: {
    showFeatured: true,
    showCategories: true,
    showCities: true,
    showAgents: true,
  },
};

const DEFAULT_GENERAL: GeneralConfig = {
  currency: 'USD',
  defaultLanguage: 'so',
  contactPhone: '+252 61 500 4420',
  whatsappNumber: '252615004420',
  email: 'info@guryasamo.so',
  officeAddress: 'Maka Al-Mukarama Road, Hodan District, Mogadishu, Somalia',
  socialLinks: {
    facebook: '',
    instagram: '',
    linkedin: '',
    x: '',
  },
};

interface BrandingContextValue {
  branding: BrandingConfig;
  homepage: HomepageConfig;
  general: GeneralConfig;
  language: Lang;
  setLanguage: (lang: Lang) => void;
  loading: boolean;
  refreshSettings: () => Promise<void>;
  applyLocalSettings: (key: 'branding' | 'homepage' | 'general', value: unknown) => void;
}

const BrandingContext = createContext<BrandingContextValue | undefined>(undefined);

export function BrandingProvider({ children }: { children: React.ReactNode }) {
  const [branding, setBranding] = useState<BrandingConfig>(DEFAULT_BRANDING);
  const [homepage, setHomepage] = useState<HomepageConfig>(DEFAULT_HOMEPAGE);
  const [general, setGeneral] = useState<GeneralConfig>(DEFAULT_GENERAL);
  const [language, setLanguage] = useState<Lang>('so');
  const [loading, setLoading] = useState(true);

  const refreshSettings = useCallback(async () => {
    try {
      const res = await apiRequest('/api/settings/public');
      if (!res.ok) return;
      const data = (await res.json()) as {
        branding?: BrandingConfig;
        homepage?: HomepageConfig;
        general?: GeneralConfig;
      };
      if (data.branding) setBranding(data.branding);
      if (data.homepage) setHomepage(data.homepage);
      if (data.general) {
        setGeneral(data.general);
        setLanguage(data.general.defaultLanguage === 'en' ? 'en' : 'so');
      }
    } catch {
      // Keep safe defaults
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  // Synchronize CSS variables, document title, and favicon dynamically
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', branding.primaryColor || '#102A43');
    root.style.setProperty('--brand-secondary', branding.secondaryColor || '#D4AF37');
    root.style.setProperty('--brand-bg', branding.backgroundColor || '#FFFFFF');

    document.title = `${branding.systemName} — ${branding.tagline}`;

    if (branding.faviconUrl) {
      let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = resolveAssetUrl(branding.faviconUrl);
    }
  }, [branding]);

  const applyLocalSettings = useCallback((key: 'branding' | 'homepage' | 'general', value: unknown) => {
    if (key === 'branding') setBranding(value as BrandingConfig);
    if (key === 'homepage') setHomepage(value as HomepageConfig);
    if (key === 'general') setGeneral(value as GeneralConfig);
  }, []);

  return (
    <BrandingContext.Provider
      value={{
        branding,
        homepage,
        general,
        language,
        setLanguage,
        loading,
        refreshSettings,
        applyLocalSettings,
      }}
    >
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  const ctx = useContext(BrandingContext);
  if (!ctx) throw new Error('useBranding must be used within BrandingProvider');
  return ctx;
}

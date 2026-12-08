import { ArrowRight, ChevronLeft, ChevronRight, MapPin, Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PropertyCard } from '../components/PropertyCard.tsx';
import { EMPTY_FILTERS, PropertySearchBar, type PropertyFilters } from '../components/PropertySearchBar.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useBranding } from '../context/BrandingContext.tsx';
import { t } from '../i18n.ts';
import { apiRequest } from '../lib/apiClient.ts';
import { resolveAssetUrl } from '../lib/assets.ts';
import { navigateTo } from '../lib/router.ts';
import type { Agent, CategoryItem, LocationItem, Property } from '../types.ts';

export function HomePage() {
  const { branding, homepage, language } = useBranding();
  const { user, apiFetch } = useAuth();

  const [slideIdx, setSlideIdx] = useState(0);
  const [properties, setProperties] = useState<Property[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState<PropertyFilters>(EMPTY_FILTERS);
  const [loading, setLoading] = useState(true);

  const slides = homepage.heroImages.length > 0
    ? homepage.heroImages
    : [{ id: 'fallback', url: '', caption: branding.tagline }];

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIdx((i) => (i + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [propRes, metaRes] = await Promise.all([
          apiRequest('/api/properties'),
          apiRequest('/api/catalog/meta'),
        ]);
        if (!active) return;
        if (propRes.ok) {
          const pData = (await propRes.json()) as { properties: Property[] };
          setProperties(pData.properties);
        }
        if (metaRes.ok) {
          const mData = (await metaRes.json()) as {
            categories: CategoryItem[];
            locations: LocationItem[];
            agents: Agent[];
          };
          setCategories(mData.categories);
          setLocations(mData.locations);
          setAgents(mData.agents);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setSavedIds(new Set());
      return;
    }
    apiFetch('/api/saved-properties')
      .then((r) => (r.ok ? r.json() : { properties: [] }))
      .then((d: { properties: Property[] }) => {
        setSavedIds(new Set(d.properties.map((p) => p.id)));
      })
      .catch(() => {});
  }, [user, apiFetch]);

  const handleToggleSave = async (propertyId: string) => {
    if (!user) {
      navigateTo('/login');
      return;
    }
    const isSaved = savedIds.has(propertyId);
    const method = isSaved ? 'DELETE' : 'POST';
    const res = await apiFetch(`/api/saved-properties/${propertyId}`, { method });
    if (res.ok) {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (isSaved) next.delete(propertyId);
        else next.add(propertyId);
        return next;
      });
    }
  };

  const handleSearchRedirect = () => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v && v !== 'All') params.set(k, v);
    });
    const qs = params.toString();
    navigateTo(qs ? `/properties?${qs}` : '/properties');
  };

  const featuredList = properties.filter((p) => p.featured).slice(0, 6);
  const displayFeatured = featuredList.length > 0 ? featuredList : properties.slice(0, 6);
  const currentSlide = slides[slideIdx % slides.length];

  return (
    <div>
      {/* Hero Section with Dynamic Admin-Managed Carousel */}
      <section className="relative min-h-[540px] lg:min-h-[600px] flex items-end bg-slate-900 overflow-hidden">
        {currentSlide.url ? (
          <img
            src={resolveAssetUrl(currentSlide.url)}
            alt={currentSlide.caption || homepage.headline}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover transition-opacity duration-500"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{ backgroundColor: branding.primaryColor || '#102A43' }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-slate-950/25" />

        {slides.length > 1 && (
          <>
            <button
              type="button"
              aria-label="Previous hero slide"
              onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
              className="absolute left-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-lg bg-black/40 text-white hover:bg-black/65 flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Next hero slide"
              onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
              className="absolute right-4 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-lg bg-black/40 text-white hover:bg-black/65 flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16 space-y-8">
          <div className="max-w-3xl space-y-4">
            {currentSlide.caption && (
              <p className="text-xs font-semibold tracking-wide text-amber-300">
                {currentSlide.caption}
              </p>
            )}
            <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-display font-bold text-white leading-[1.08] tracking-tight">
              {homepage.headline}
            </h1>
            <p className="text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
              {homepage.subtitle}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigateTo(homepage.ctaDestination || '/properties')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-slate-950 rounded-lg transition-opacity hover:opacity-90 min-h-[44px]"
                style={{ backgroundColor: branding.secondaryColor || '#D4AF37' }}
              >
                <span>{homepage.ctaText}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              {slides.length > 1 && (
                <div className="flex items-center gap-2">
                  {slides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`View slide ${idx + 1}`}
                      onClick={() => setSlideIdx(idx)}
                      className={`h-2 rounded-sm transition-all ${
                        idx === slideIdx ? 'w-7 bg-white' : 'w-2 bg-white/45 hover:bg-white/75'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Search Filter Bar */}
          <PropertySearchBar
            filters={filters}
            categories={categories}
            locations={locations}
            onChange={setFilters}
            onSearch={handleSearchRedirect}
            onReset={() => setFilters(EMPTY_FILTERS)}
          />
        </div>
      </section>

      {/* Featured Properties */}
      {homepage.sections.showFeatured && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-950">
                {t(language, 'featuredTitle')}
              </h2>
              <p className="text-sm text-slate-600">{t(language, 'featuredSubtitle')}</p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('/properties')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:underline whitespace-nowrap shrink-0"
            >
              <span>{t(language, 'allProperties')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-96 bg-slate-100 rounded-xl border border-slate-200" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayFeatured.map((prop) => (
                <PropertyCard
                  key={prop.id}
                  property={prop}
                  saved={savedIds.has(prop.id)}
                  onToggleSave={handleToggleSave}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* Property Categories */}
      {homepage.sections.showCategories && categories.length > 0 && (
        <section className="bg-slate-50 border-y border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-950">
                {t(language, 'categoriesTitle')}
              </h2>
              <p className="text-sm text-slate-600">
                Residential homes, coastal villas, retail shops, offices, warehouses, and surveyed land.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {categories.map((cat, idx) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigateTo(`/properties?category=${encodeURIComponent(cat.name)}`)}
                  className="text-left p-5 bg-white border border-slate-200 rounded-xl hover:border-slate-400 transition-colors space-y-2"
                >
                  <div className="text-xs font-mono-num text-slate-400">
                    {String(idx + 1).padStart(2, '0')}
                  </div>
                  <h3 className="text-base font-display font-bold text-slate-900">{cat.name}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                    {cat.description}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Cities in Somalia */}
      {homepage.sections.showCities && locations.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
          <div className="space-y-1">
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-950">
              {t(language, 'citiesTitle')}
            </h2>
            <p className="text-sm text-slate-600">
              Verified listings and regional brokerage coverage across major Somali urban centers.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {locations.map((loc) => (
              <button
                key={loc.id}
                type="button"
                onClick={() => navigateTo(`/properties?city=${encodeURIComponent(loc.city)}`)}
                className="text-left p-4 bg-white border border-slate-200 rounded-xl hover:border-slate-400 transition-colors space-y-1.5"
              >
                <div className="inline-flex items-center gap-1.5 text-sm font-display font-bold text-slate-900">
                  <MapPin className="w-4 h-4 text-slate-500" />
                  <span>{loc.city}</span>
                </div>
                <p className="text-xs text-slate-500 truncate">
                  {loc.districts.slice(0, 3).join(' · ')}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Licensed Property Advisors */}
      {homepage.sections.showAgents && agents.length > 0 && (
        <section className="bg-slate-50 border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-2xl sm:text-3xl font-display font-bold text-slate-950">
                  {t(language, 'agentsTitle')}
                </h2>
                <p className="text-sm text-slate-600">
                  Connect directly with local real estate specialists for property tours and title verification.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateTo('/agents')}
                className="text-sm font-semibold text-slate-900 hover:underline whitespace-nowrap"
              >
                View All Advisors
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {agents.slice(0, 3).map((agent) => (
                <div
                  key={agent.id}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-center gap-4">
                    {agent.photoUrl ? (
                      <img
                        src={resolveAssetUrl(agent.photoUrl)}
                        alt={agent.fullName}
                        referrerPolicy="no-referrer"
                        className="w-16 h-16 rounded-xl object-cover border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div
                        className="w-16 h-16 rounded-xl flex items-center justify-center text-white font-display font-bold text-lg shrink-0"
                        style={{ backgroundColor: branding.primaryColor || '#102A43' }}
                      >
                        {agent.fullName
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </div>
                    )}
                    <div>
                      <h3 className="text-base font-display font-bold text-slate-950">
                        {agent.fullName}
                      </h3>
                      <p className="text-xs text-slate-600">{agent.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {agent.city} · {agent.licenseNo}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed line-clamp-3">{agent.bio}</p>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-medium">
                    <a
                      href={`tel:${agent.phone}`}
                      className="inline-flex items-center gap-1.5 text-slate-800 hover:underline font-mono-num"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      {agent.phone}
                    </a>
                    <a
                      href={`https://wa.me/${agent.whatsapp}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-700 hover:underline font-semibold"
                    >
                      WhatsApp
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useState } from 'react';
import { useBranding } from '../context/BrandingContext.tsx';
import { t } from '../i18n.ts';
import type { CategoryItem, LocationItem } from '../types.ts';

export interface PropertyFilters {
  search: string;
  city: string;
  district: string;
  category: string;
  listingType: string;
  minPrice: string;
  maxPrice: string;
  bedrooms: string;
  bathrooms: string;
  minSize: string;
}

export const EMPTY_FILTERS: PropertyFilters = {
  search: '',
  city: 'All',
  district: 'All',
  category: 'All',
  listingType: 'All',
  minPrice: '',
  maxPrice: '',
  bedrooms: '',
  bathrooms: '',
  minSize: '',
};

interface PropertySearchBarProps {
  filters: PropertyFilters;
  categories: CategoryItem[];
  locations: LocationItem[];
  lockListingType?: 'Sale' | 'Rent';
  onChange: (next: PropertyFilters) => void;
  onSearch: () => void;
  onReset: () => void;
}

export function PropertySearchBar({
  filters,
  categories,
  locations,
  lockListingType,
  onChange,
  onSearch,
  onReset,
}: PropertySearchBarProps) {
  const { branding, language } = useBranding();
  const [expanded, setExpanded] = useState(false);

  const selectedLocation = locations.find((l) => l.city === filters.city);
  const districts = selectedLocation?.districts || [];

  const update = (key: keyof PropertyFilters, value: string) => {
    const next = { ...filters, [key]: value };
    if (key === 'city') next.district = 'All';
    onChange(next);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSearch();
      }}
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4"
    >
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-4 relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => update('search', e.target.value)}
            placeholder={t(language, 'searchPlaceholder')}
            className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900"
          />
        </div>

        <div className="md:col-span-2">
          <select
            aria-label={t(language, 'city')}
            value={filters.city}
            onChange={(e) => update('city', e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="All">All Cities</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.city}>
                {loc.city}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <select
            aria-label={t(language, 'category')}
            value={filters.category}
            onChange={(e) => update('category', e.target.value)}
            className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="All">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.name}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        {!lockListingType && (
          <div className="md:col-span-2">
            <select
              aria-label={t(language, 'listingType')}
              value={filters.listingType}
              onChange={(e) => update('listingType', e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="All">Sale & Rent</option>
              <option value="Sale">{t(language, 'forSale')}</option>
              <option value="Rent">{t(language, 'forRent')}</option>
            </select>
          </div>
        )}

        <div className={`${lockListingType ? 'md:col-span-4' : 'md:col-span-2'} flex items-center gap-2`}>
          <button
            type="submit"
            className="flex-1 py-2.5 px-4 text-sm font-semibold text-white rounded-lg min-h-[42px] whitespace-nowrap"
            style={{ backgroundColor: branding.primaryColor || '#102A43' }}
          >
            {t(language, 'searchBtn')}
          </button>
          <button
            type="button"
            aria-label="Toggle advanced filters"
            onClick={() => setExpanded((v) => !v)}
            className="p-2.5 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 min-h-[42px]"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="pt-3 border-t border-slate-200 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t(language, 'district')}</label>
            <select
              value={filters.district}
              onChange={(e) => update('district', e.target.value)}
              disabled={districts.length === 0}
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-50"
            >
              <option value="All">Any District</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t(language, 'minPrice')} ($)</label>
            <input
              type="number"
              min="0"
              value={filters.minPrice}
              onChange={(e) => update('minPrice', e.target.value)}
              placeholder="0"
              className="w-full px-2.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t(language, 'maxPrice')} ($)</label>
            <input
              type="number"
              min="0"
              value={filters.maxPrice}
              onChange={(e) => update('maxPrice', e.target.value)}
              placeholder="Any"
              className="w-full px-2.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t(language, 'bedrooms')}</label>
            <select
              value={filters.bedrooms}
              onChange={(e) => update('bedrooms', e.target.value)}
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Any</option>
              <option value="1">1+</option>
              <option value="2">2+</option>
              <option value="3">3+</option>
              <option value="4">4+</option>
              <option value="5">5+</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t(language, 'bathrooms')}</label>
            <select
              value={filters.bathrooms}
              onChange={(e) => update('bathrooms', e.target.value)}
              className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Any</option>
              <option value="1">1+</option>
              <option value="2">2+</option>
              <option value="3">3+</option>
              <option value="4">4+</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">{t(language, 'minSize')}</label>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min="0"
                value={filters.minSize}
                onChange={(e) => update('minSize', e.target.value)}
                placeholder="100"
                className="w-full px-2.5 py-2 text-sm font-mono-num border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={onReset}
                title={t(language, 'resetBtn')}
                className="p-2 text-slate-500 hover:text-slate-900 border border-slate-300 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

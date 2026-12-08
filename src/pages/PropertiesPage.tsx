import { useCallback, useEffect, useState } from 'react';
import { PropertyCard } from '../components/PropertyCard.tsx';
import { EMPTY_FILTERS, PropertySearchBar, type PropertyFilters } from '../components/PropertySearchBar.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../lib/apiClient.ts';
import { navigateTo } from '../lib/router.ts';
import type { CategoryItem, LocationItem, Property } from '../types.ts';

interface PropertiesPageProps {
  mode?: 'all' | 'buy' | 'rent';
}

export function PropertiesPage({ mode = 'all' }: PropertiesPageProps) {
  const { user, apiFetch } = useAuth();
  const lockListingType = mode === 'buy' ? 'Sale' : mode === 'rent' ? 'Rent' : undefined;

  const [filters, setFilters] = useState<PropertyFilters>(() => {
    const params = new URLSearchParams(window.location.search);
    return {
      search: params.get('search') || '',
      city: params.get('city') || 'All',
      district: params.get('district') || 'All',
      category: params.get('category') || 'All',
      listingType: lockListingType || params.get('listingType') || 'All',
      minPrice: params.get('minPrice') || '',
      maxPrice: params.get('maxPrice') || '',
      bedrooms: params.get('bedrooms') || '',
      bathrooms: params.get('bathrooms') || '',
      minSize: params.get('minSize') || '',
    };
  });

  const [properties, setProperties] = useState<Property[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const fetchProperties = useCallback(
    async (activeFilters: PropertyFilters) => {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (activeFilters.search) params.set('search', activeFilters.search);
        if (activeFilters.city !== 'All') params.set('city', activeFilters.city);
        if (activeFilters.district !== 'All') params.set('district', activeFilters.district);
        if (activeFilters.category !== 'All') params.set('category', activeFilters.category);
        const typeVal = lockListingType || activeFilters.listingType;
        if (typeVal !== 'All') params.set('listingType', typeVal);
        if (activeFilters.minPrice) params.set('minPrice', activeFilters.minPrice);
        if (activeFilters.maxPrice) params.set('maxPrice', activeFilters.maxPrice);
        if (activeFilters.bedrooms) params.set('bedrooms', activeFilters.bedrooms);
        if (activeFilters.bathrooms) params.set('bathrooms', activeFilters.bathrooms);
        if (activeFilters.minSize) params.set('minSize', activeFilters.minSize);

        const res = await apiRequest(`/api/properties?${params.toString()}`);
        if (res.ok) {
          const data = (await res.json()) as { properties: Property[] };
          setProperties(data.properties);
        }
      } finally {
        setLoading(false);
      }
    },
    [lockListingType]
  );

  useEffect(() => {
    const updated: PropertyFilters = {
      ...EMPTY_FILTERS,
      listingType: lockListingType || 'All',
    };
    const params = new URLSearchParams(window.location.search);
    if (params.get('city')) updated.city = params.get('city')!;
    if (params.get('category')) updated.category = params.get('category')!;
    if (params.get('search')) updated.search = params.get('search')!;
    setFilters(updated);
    fetchProperties(updated);
  }, [mode, lockListingType, fetchProperties]);

  useEffect(() => {
    apiRequest('/api/catalog/meta')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { categories: CategoryItem[]; locations: LocationItem[] } | null) => {
        if (d) {
          setCategories(d.categories);
          setLocations(d.locations);
        }
      })
      .catch(() => {});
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
    const res = await apiFetch(`/api/saved-properties/${propertyId}`, {
      method: isSaved ? 'DELETE' : 'POST',
    });
    if (res.ok) {
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (isSaved) next.delete(propertyId);
        else next.add(propertyId);
        return next;
      });
    }
  };

  const title =
    mode === 'buy'
      ? 'Properties for Sale in Somalia'
      : mode === 'rent'
      ? 'Properties for Rent in Somalia'
      : 'All Available Properties';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-display font-bold text-slate-950">{title}</h1>
        <p className="text-sm text-slate-600">
          Filter by Somali city, district, category, price range, bedrooms, bathrooms, and size.
        </p>
      </div>

      <PropertySearchBar
        filters={filters}
        categories={categories}
        locations={locations}
        lockListingType={lockListingType}
        onChange={setFilters}
        onSearch={() => fetchProperties(filters)}
        onReset={() => {
          const cleared: PropertyFilters = {
            ...EMPTY_FILTERS,
            listingType: lockListingType || 'All',
          };
          setFilters(cleared);
          fetchProperties(cleared);
        }}
      />

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span className="font-mono-num">{properties.length} properties found</span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-96 bg-slate-100 rounded-xl border border-slate-200" />
          ))}
        </div>
      ) : properties.length === 0 ? (
        <div className="p-12 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-3">
          <h2 className="text-lg font-display font-semibold text-slate-900">No Matching Properties</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Try adjusting your price range, clearing the district filter, or searching another city.
          </p>
          <button
            type="button"
            onClick={() => {
              const cleared: PropertyFilters = { ...EMPTY_FILTERS, listingType: lockListingType || 'All' };
              setFilters(cleared);
              fetchProperties(cleared);
            }}
            className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {properties.map((prop) => (
            <PropertyCard
              key={prop.id}
              property={prop}
              saved={savedIds.has(prop.id)}
              onToggleSave={handleToggleSave}
            />
          ))}
        </div>
      )}
    </div>
  );
}

import { Check, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ImageUploader } from '../components/ImageUploader.tsx';
import { PropertyCard } from '../components/PropertyCard.tsx';
import { EMPTY_FILTERS, PropertySearchBar, type PropertyFilters } from '../components/PropertySearchBar.tsx';
import { UserSidebar, type UserSection } from '../components/UserSidebar.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useBranding } from '../context/BrandingContext.tsx';
import { apiRequest } from '../lib/apiClient.ts';
import { resolveAssetUrl } from '../lib/assets.ts';
import { navigateTo } from '../lib/router.ts';
import type { CategoryItem, Inquiry, LocationItem, Property } from '../types.ts';

export function UserDashboardPage() {
  const { user, apiFetch, updateLocalUser, changePassword, logout } = useAuth();
  const { branding, general } = useBranding();

  const [section, setSection] = useState<UserSection>('overview');
  const [properties, setProperties] = useState<Property[]>([]);
  const [savedProps, setSavedProps] = useState<Property[]>([]);
  const [myListings, setMyListings] = useState<Property[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [filters, setFilters] = useState<PropertyFilters>(EMPTY_FILTERS);

  // Profile & password form states
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profileMsg, setProfileMsg] = useState('');

  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');

  // Submit listing form
  const [propTitle, setPropTitle] = useState('');
  const [propDesc, setPropDesc] = useState('');
  const [propCat, setPropCat] = useState('Houses');
  const [propType, setPropType] = useState<'Sale' | 'Rent'>('Sale');
  const [propPrice, setPropPrice] = useState('');
  const [propCity, setPropCity] = useState('Mogadishu');
  const [propDistrict, setPropDistrict] = useState('Hodan');
  const [propAddress, setPropAddress] = useState('');
  const [propSize, setPropSize] = useState('');
  const [propBeds, setPropBeds] = useState('3');
  const [propBaths, setPropBaths] = useState('2');
  const [propImages, setPropImages] = useState<string[]>([]);
  const [submitMsg, setSubmitMsg] = useState('');
  const [submitErr, setSubmitErr] = useState('');

  const loadData = useCallback(async () => {
    const [pRes, sRes, mRes, iRes, metaRes] = await Promise.all([
      apiRequest('/api/properties'),
      apiFetch('/api/saved-properties'),
      apiFetch('/api/properties?mine=true'),
      apiFetch('/api/inquiries/mine'),
      apiRequest('/api/catalog/meta'),
    ]);
    if (pRes.ok) {
      const d = (await pRes.json()) as { properties: Property[] };
      setProperties(d.properties);
    }
    if (sRes.ok) {
      const d = (await sRes.json()) as { properties: Property[] };
      setSavedProps(d.properties);
    }
    if (mRes.ok) {
      const d = (await mRes.json()) as { properties: Property[] };
      setMyListings(d.properties);
    }
    if (iRes.ok) {
      const d = (await iRes.json()) as { inquiries: Inquiry[] };
      setInquiries(d.inquiries);
    }
    if (metaRes.ok) {
      const d = (await metaRes.json()) as { categories: CategoryItem[]; locations: LocationItem[] };
      setCategories(d.categories);
      setLocations(d.locations);
    }
  }, [apiFetch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const savedIdSet = new Set(savedProps.map((p) => p.id));

  const toggleSave = async (propertyId: string) => {
    const isSaved = savedIdSet.has(propertyId);
    const res = await apiFetch(`/api/saved-properties/${propertyId}`, {
      method: isSaved ? 'DELETE' : 'POST',
    });
    if (res.ok) {
      loadData();
    }
  };

  const runSearch = async (activeFilters: PropertyFilters) => {
    const params = new URLSearchParams();
    if (activeFilters.search) params.set('search', activeFilters.search);
    if (activeFilters.city !== 'All') params.set('city', activeFilters.city);
    if (activeFilters.district !== 'All') params.set('district', activeFilters.district);
    if (activeFilters.category !== 'All') params.set('category', activeFilters.category);
    if (activeFilters.listingType !== 'All') params.set('listingType', activeFilters.listingType);
    if (activeFilters.minPrice) params.set('minPrice', activeFilters.minPrice);
    if (activeFilters.maxPrice) params.set('maxPrice', activeFilters.maxPrice);
    if (activeFilters.bedrooms) params.set('bedrooms', activeFilters.bedrooms);
    if (activeFilters.bathrooms) params.set('bathrooms', activeFilters.bathrooms);
    if (activeFilters.minSize) params.set('minSize', activeFilters.minSize);

    const res = await apiRequest(`/api/properties?${params.toString()}`);
    if (res.ok) {
      const d = (await res.json()) as { properties: Property[] };
      setProperties(d.properties);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg('');
    const res = await apiFetch('/api/account/profile', {
      method: 'PATCH',
      body: JSON.stringify({ fullName, email, phone }),
    });
    if (res.ok) {
      const d = (await res.json()) as { user: NonNullable<typeof user> };
      updateLocalUser(d.user);
      setProfileMsg('Profile updated.');
    }
  };

  const handlePassChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassErr('');
    setPassMsg('');
    try {
      await changePassword(currPass, newPass);
      setCurrPass('');
      setNewPass('');
      setPassMsg('Password changed successfully.');
    } catch (err) {
      setPassErr(err instanceof Error ? err.message : 'Unable to change password.');
    }
  };

  const handleSubmitProperty = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitErr('');
    setSubmitMsg('');
    try {
      const res = await apiFetch('/api/properties', {
        method: 'POST',
        body: JSON.stringify({
          title: propTitle,
          description: propDesc,
          category: propCat,
          listingType: propType,
          price: Number(propPrice),
          currency: general.currency || 'USD',
          city: propCity,
          district: propDistrict,
          address: propAddress,
          sizeSqm: Number(propSize || 0),
          bedrooms: Number(propBeds || 0),
          bathrooms: Number(propBaths || 0),
          images: propImages,
        }),
      });
      const d = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(d.error || 'Failed to submit listing.');
      setSubmitMsg('Listing submitted for administrator approval.');
      setPropTitle('');
      setPropDesc('');
      setPropPrice('');
      setPropAddress('');
      setPropImages([]);
      loadData();
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : 'Submission error.');
    }
  };

  const handleDeleteMyListing = async (id: string) => {
    const res = await apiFetch(`/api/properties/${id}`, { method: 'DELETE' });
    if (res.ok) loadData();
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <UserSidebar
        activeSection={section}
        onSelect={setSection}
        username={user?.fullName || user?.username || 'User'}
        onLogout={async () => {
          await logout();
          navigateTo('/');
        }}
      />

      <main className="flex-1 p-5 sm:p-8 space-y-8 overflow-x-hidden">
        {/* Welcome Header */}
        <header className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-display font-bold text-slate-950">
              Welcome, {user?.fullName || user?.username}
            </h1>
            <p className="text-sm text-slate-600">
              {user?.role === 'AGENT' ? 'Authorized Property Agent' : 'Registered Member'} · {user?.username}
            </p>
          </div>
          <div className="text-xs text-slate-600 space-y-0.5 sm:text-right">
            <div>Support Desk: <span className="font-mono-num">{general.contactPhone}</span></div>
            <div>{general.email}</div>
          </div>
        </header>

        {section === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="text-xs text-slate-500">Available Properties</div>
                <div className="text-2xl font-display font-bold font-mono-num text-slate-950 mt-1">
                  {properties.length}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="text-xs text-slate-500">Saved Properties</div>
                <div className="text-2xl font-display font-bold font-mono-num text-slate-950 mt-1">
                  {savedProps.length}
                </div>
              </div>
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <div className="text-xs text-slate-500">Submitted Inquiries</div>
                <div className="text-2xl font-display font-bold font-mono-num text-slate-950 mt-1">
                  {inquiries.length}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h2 className="text-xl font-display font-bold text-slate-950">Available Properties</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {properties.map((p) => (
                  <PropertyCard
                    key={p.id}
                    property={p}
                    saved={savedIdSet.has(p.id)}
                    onToggleSave={toggleSave}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {section === 'search' && (
          <div className="space-y-6">
            <h2 className="text-xl font-display font-bold text-slate-950">Search Properties</h2>
            <PropertySearchBar
              filters={filters}
              categories={categories}
              locations={locations}
              onChange={setFilters}
              onSearch={() => runSearch(filters)}
              onReset={() => {
                setFilters(EMPTY_FILTERS);
                runSearch(EMPTY_FILTERS);
              }}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {properties.map((p) => (
                <PropertyCard
                  key={p.id}
                  property={p}
                  saved={savedIdSet.has(p.id)}
                  onToggleSave={toggleSave}
                />
              ))}
            </div>
          </div>
        )}

        {section === 'saved' && (
          <div className="space-y-4">
            <h2 className="text-xl font-display font-bold text-slate-950">Saved Properties</h2>
            {savedProps.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-600">
                You have not saved any properties yet. Click the bookmark icon on any listing to save it here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {savedProps.map((p) => (
                  <PropertyCard
                    key={p.id}
                    property={p}
                    saved
                    onToggleSave={toggleSave}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {section === 'submit' && (
          <div className="space-y-8 max-w-4xl">
            <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div>
                <h2 className="text-xl font-display font-bold text-slate-950">Submit a Property Listing</h2>
                <p className="text-sm text-slate-600">
                  Submitted properties enter Pending Approval for administrator verification before appearing publicly.
                </p>
              </div>

              {submitMsg && (
                <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
                  {submitMsg}
                </div>
              )}
              {submitErr && (
                <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                  {submitErr}
                </div>
              )}

              <form onSubmit={handleSubmitProperty} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Property Title</label>
                    <input
                      type="text"
                      required
                      value={propTitle}
                      onChange={(e) => setPropTitle(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
                      <select
                        value={propCat}
                        onChange={(e) => setPropCat(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {categories.map((c) => (
                          <option key={c.id} value={c.name}>{c.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Type</label>
                      <select
                        value={propType}
                        onChange={(e) => setPropType(e.target.value as 'Sale' | 'Rent')}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        <option value="Sale">Sale</option>
                        <option value="Rent">Rent</option>
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Price (USD)</label>
                    <input
                      type="number"
                      required
                      min="0"
                      value={propPrice}
                      onChange={(e) => setPropPrice(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
                    <select
                      value={propCity}
                      onChange={(e) => setPropCity(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {locations.map((l) => (
                        <option key={l.id} value={l.city}>{l.city}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">District</label>
                    <input
                      type="text"
                      required
                      value={propDistrict}
                      onChange={(e) => setPropDistrict(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Size (m²)</label>
                    <input
                      type="number"
                      min="0"
                      value={propSize}
                      onChange={(e) => setPropSize(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
                    <input
                      type="text"
                      value={propAddress}
                      onChange={(e) => setPropAddress(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Bedrooms</label>
                    <input
                      type="number"
                      min="0"
                      value={propBeds}
                      onChange={(e) => setPropBeds(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Bathrooms</label>
                    <input
                      type="number"
                      min="0"
                      value={propBaths}
                      onChange={(e) => setPropBaths(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
                  <textarea
                    rows={3}
                    required
                    minLength={10}
                    value={propDesc}
                    onChange={(e) => setPropDesc(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="space-y-2">
                  <ImageUploader
                    label="Property Images"
                    multiple
                    onUploaded={(url) => setPropImages((prev) => [...prev, url])}
                  />
                  {propImages.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {propImages.map((img, i) => (
                        <div key={`${img}-${i}`} className="relative">
                          <img src={resolveAssetUrl(img)} alt="" className="w-20 h-16 object-cover rounded border border-slate-200" />
                          <button
                            type="button"
                            onClick={() => setPropImages((prev) => prev.filter((_, idx) => idx !== i))}
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white rounded-lg"
                  style={{ backgroundColor: branding.primaryColor || '#102A43' }}
                >
                  <Plus className="w-4 h-4" />
                  Submit Property
                </button>
              </form>
            </div>

            {myListings.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h3 className="text-lg font-display font-bold text-slate-950">My Submitted Listings</h3>
                <div className="divide-y divide-slate-200">
                  {myListings.map((item) => (
                    <div key={item.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                        <div className="text-xs text-slate-500">
                          {item.propertyCode} · {item.city} · {item.status}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteMyListing(item.id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                        aria-label="Delete listing"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {section === 'inquiries' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-xl font-display font-bold text-slate-950">My Property Inquiries</h2>
            {inquiries.length === 0 ? (
              <p className="text-sm text-slate-600">You have not submitted any property inquiries yet.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {inquiries.map((inq) => (
                  <div key={inq.id} className="py-4 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">{inq.propertyTitle}</span>
                      <span className="text-xs font-medium text-slate-600">{inq.status}</span>
                    </div>
                    <p className="text-sm text-slate-600">{inq.message}</p>
                    <p className="text-xs text-slate-400 font-mono-num">
                      {new Date(inq.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {section === 'settings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 max-w-4xl">
            <form onSubmit={handleSaveProfile} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-display font-bold text-slate-950">Profile Information</h2>
              {profileMsg && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  {profileMsg}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white rounded-lg"
                style={{ backgroundColor: branding.primaryColor || '#102A43' }}
              >
                Save Profile
              </button>
            </form>

            <form onSubmit={handlePassChange} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <h2 className="text-lg font-display font-bold text-slate-950">Change Password</h2>
              {passMsg && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  {passMsg}
                </div>
              )}
              {passErr && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                  {passErr}
                </div>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={currPass}
                  onChange={(e) => setCurrPass(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">New Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white rounded-lg"
                style={{ backgroundColor: branding.primaryColor || '#102A43' }}
              >
                Update Password
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

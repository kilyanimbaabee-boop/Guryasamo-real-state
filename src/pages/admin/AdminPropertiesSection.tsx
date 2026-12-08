import { CheckCircle2, Edit3, Plus, Trash2, XCircle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ImageUploader } from '../../components/ImageUploader.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { useBranding } from '../../context/BrandingContext.tsx';
import { apiRequest } from '../../lib/apiClient.ts';
import { resolveAssetUrl } from '../../lib/assets.ts';
import type { Agent, CategoryItem, LocationItem, Property } from '../../types.ts';

export function AdminPropertiesSection() {
  const { apiFetch } = useAuth();
  const { branding } = useBranding();
  const [properties, setProperties] = useState<Property[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [statusFilter, setStatusFilter] = useState('All');
  const [editing, setEditing] = useState<Property | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Houses');
  const [listingType, setListingType] = useState<'Sale' | 'Rent'>('Sale');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<'USD' | 'SOS'>('USD');
  const [city, setCity] = useState('Mogadishu');
  const [district, setDistrict] = useState('Hodan');
  const [address, setAddress] = useState('');
  const [sizeSqm, setSizeSqm] = useState('');
  const [bedrooms, setBedrooms] = useState('3');
  const [bathrooms, setBathrooms] = useState('2');
  const [facilitiesText, setFacilitiesText] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [ownerPhone, setOwnerPhone] = useState('');
  const [agentId, setAgentId] = useState('agent-1');
  const [status, setStatus] = useState<Property['status']>('Available');
  const [featured, setFeatured] = useState(false);
  const [images, setImages] = useState<string[]>([]);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    const [pRes, mRes] = await Promise.all([
      apiFetch(`/api/properties?status=${encodeURIComponent(statusFilter)}`),
      apiRequest('/api/catalog/meta'),
    ]);
    if (pRes.ok) {
      const d = (await pRes.json()) as { properties: Property[] };
      setProperties(d.properties);
    }
    if (mRes.ok) {
      const d = (await mRes.json()) as {
        categories: CategoryItem[];
        locations: LocationItem[];
        agents: Agent[];
      };
      setCategories(d.categories);
      setLocations(d.locations);
      setAgents(d.agents);
    }
  }, [apiFetch, statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openNewForm = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory(categories[0]?.name || 'Houses');
    setListingType('Sale');
    setPrice('');
    setCurrency('USD');
    setCity(locations[0]?.city || 'Mogadishu');
    setDistrict(locations[0]?.districts[0] || 'Hodan');
    setAddress('');
    setSizeSqm('');
    setBedrooms('3');
    setBathrooms('2');
    setFacilitiesText('Solar Power, Security, Parking');
    setOwnerName('');
    setOwnerPhone('');
    setAgentId(agents[0]?.id || 'agent-1');
    setStatus('Available');
    setFeatured(false);
    setImages([]);
    setError('');
    setShowForm(true);
  };

  const openEditForm = (p: Property) => {
    setEditing(p);
    setTitle(p.title);
    setDescription(p.description);
    setCategory(p.category);
    setListingType(p.listingType);
    setPrice(String(p.price));
    setCurrency(p.currency);
    setCity(p.city);
    setDistrict(p.district);
    setAddress(p.address);
    setSizeSqm(String(p.sizeSqm));
    setBedrooms(String(p.bedrooms));
    setBathrooms(String(p.bathrooms));
    setFacilitiesText(p.facilities.join(', '));
    setOwnerName(p.ownerName);
    setOwnerPhone(p.ownerPhone);
    setAgentId(p.agentId || '');
    setStatus(p.status);
    setFeatured(p.featured);
    setImages(p.images);
    setError('');
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const payload = {
      title,
      description,
      category,
      listingType,
      price: Number(price),
      currency,
      city,
      district,
      address,
      sizeSqm: Number(sizeSqm || 0),
      bedrooms: Number(bedrooms || 0),
      bathrooms: Number(bathrooms || 0),
      facilities: facilitiesText.split(',').map((s) => s.trim()).filter(Boolean),
      ownerName,
      ownerPhone,
      agentId,
      status,
      featured,
      images,
    };

    const res = await apiFetch(editing ? `/api/properties/${editing.id}` : '/api/properties', {
      method: editing ? 'PATCH' : 'POST',
      body: JSON.stringify(payload),
    });
    const d = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(d.error || 'Failed to save property.');
      return;
    }
    setShowForm(false);
    loadAll();
  };

  const setPropertyStatus = async (id: string, nextStatus: Property['status']) => {
    const res = await apiFetch(`/api/properties/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) loadAll();
  };

  const deleteProperty = async (id: string) => {
    const res = await apiFetch(`/api/properties/${id}`, { method: 'DELETE' });
    if (res.ok) loadAll();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-slate-950">Property Management</h2>
          <p className="text-sm text-slate-600">Add, edit, approve, reject, or remove property listings.</p>
        </div>
        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white rounded-lg whitespace-nowrap shrink-0"
          style={{ backgroundColor: branding.primaryColor || '#102A43' }}
        >
          <Plus className="w-4 h-4" />
          Add Property
        </button>
      </div>

      {/* Filter tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-slate-200 rounded-lg w-fit">
        {['All', 'Available', 'Pending Approval', 'Rented', 'Sold', 'Rejected'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
              statusFilter === st ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-display font-bold text-slate-950">
              {editing ? `Edit ${editing.propertyCode}` : 'Add New Property'}
            </h3>
            <button type="button" onClick={() => setShowForm(false)} className="text-sm text-slate-500 hover:text-slate-900">
              Cancel
            </button>
          </div>
          {error && <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{error}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Title</label>
              <input type="text" required value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value as Property['status'])} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="Available">Available</option>
                <option value="Pending Approval">Pending Approval</option>
                <option value="Rented">Rented</option>
                <option value="Sold">Sold</option>
                <option value="Rejected">Rejected</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Category</label>
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Listing Type</label>
              <select value={listingType} onChange={(e) => setListingType(e.target.value as 'Sale' | 'Rent')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="Sale">Sale</option>
                <option value="Rent">Rent</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Price</label>
              <input type="number" required min="0" value={price} onChange={(e) => setPrice(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Currency</label>
              <select value={currency} onChange={(e) => setCurrency(e.target.value as 'USD' | 'SOS')} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                <option value="USD">USD ($)</option>
                <option value="SOS">SOS</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
              <select value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {locations.map((l) => <option key={l.id} value={l.city}>{l.city}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">District</label>
              <input type="text" required value={district} onChange={(e) => setDistrict(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
              <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Size (m²)</label>
              <input type="number" min="0" value={sizeSqm} onChange={(e) => setSizeSqm(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bedrooms</label>
              <input type="number" min="0" value={bedrooms} onChange={(e) => setBedrooms(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Bathrooms</label>
              <input type="number" min="0" value={bathrooms} onChange={(e) => setBathrooms(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Assigned Agent</label>
              <select value={agentId} onChange={(e) => setAgentId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
                {agents.map((a) => <option key={a.id} value={a.id}>{a.fullName}</option>)}
              </select>
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
                Featured
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Owner Name</label>
              <input type="text" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Owner Phone</label>
              <input type="text" value={ownerPhone} onChange={(e) => setOwnerPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Facilities (comma-separated)</label>
              <input type="text" value={facilitiesText} onChange={(e) => setFacilitiesText(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Description</label>
            <textarea rows={3} required minLength={10} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>

          <div className="space-y-2">
            <ImageUploader label="Property Gallery Images" multiple onUploaded={(url) => setImages((prev) => [...prev, url])} />
            {images.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {images.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative">
                    <img src={resolveAssetUrl(url)} alt="" className="w-20 h-16 object-cover rounded border border-slate-200" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-600 text-white text-xs flex items-center justify-center"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button type="submit" className="px-5 py-2.5 text-sm font-semibold text-white rounded-lg" style={{ backgroundColor: branding.primaryColor || '#102A43' }}>
            {editing ? 'Update Property' : 'Create Property'}
          </button>
        </form>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
            <tr>
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">Property</th>
              <th className="py-3 px-4">Location</th>
              <th className="py-3 px-4 text-right">Price</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {properties.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50/70">
                <td className="py-3 px-4 font-mono-num text-xs text-slate-600">{p.propertyCode}</td>
                <td className="py-3 px-4">
                  <div className="font-semibold text-slate-900">{p.title}</div>
                  <div className="text-xs text-slate-500">{p.category} · {p.listingType}</div>
                </td>
                <td className="py-3 px-4 text-slate-600">{p.district}, {p.city}</td>
                <td className="py-3 px-4 text-right font-mono-num font-semibold text-slate-900">
                  ${p.price.toLocaleString()}
                </td>
                <td className="py-3 px-4 text-xs font-medium text-slate-700">{p.status}</td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-1">
                    {p.status === 'Pending Approval' && (
                      <>
                        <button
                          type="button"
                          title="Approve"
                          onClick={() => setPropertyStatus(p.id, 'Available')}
                          className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Reject"
                          onClick={() => setPropertyStatus(p.id, 'Rejected')}
                          className="p-1.5 text-amber-700 hover:bg-amber-50 rounded"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      title="Edit"
                      onClick={() => openEditForm(p)}
                      className="p-1.5 text-slate-700 hover:bg-slate-100 rounded"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      title="Delete"
                      onClick={() => deleteProperty(p.id)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

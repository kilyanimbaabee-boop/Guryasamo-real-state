import { Check, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ImageUploader } from '../../components/ImageUploader.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { useBranding } from '../../context/BrandingContext.tsx';
import { apiRequest } from '../../lib/apiClient.ts';
import type { AdminOverviewData, Agent, CategoryItem, Customer, GeneralConfig, Inquiry, LocationItem } from '../../types.ts';

export function AdminAgentsSection() {
  const { apiFetch } = useAuth();
  const { branding } = useBranding();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [fullName, setFullName] = useState('');
  const [title, setTitle] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Mogadishu');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/agents');
    if (res.ok) {
      const d = (await res.json()) as { agents: Agent[] };
      setAgents(d.agents);
    }
  }, [apiFetch]);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/agents', {
      method: 'POST',
      body: JSON.stringify({ fullName, title, phone, email, city, bio, photoUrl }),
    });
    if (res.ok) {
      setFullName(''); setTitle(''); setPhone(''); setEmail(''); setBio(''); setPhotoUrl('');
      load();
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-slate-950">Agent Management</h2>
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-3xl">
        <h3 className="text-base font-display font-bold text-slate-950">Add Licensed Agent</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input required placeholder="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Role Title" value={title} onChange={(e) => setTitle(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Phone (+252...)" value={phone} onChange={(e) => setPhone(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <ImageUploader label="Photo" value={photoUrl} onUploaded={setPhotoUrl} onRemove={() => setPhotoUrl('')} />
        </div>
        <textarea rows={2} placeholder="Short bio" value={bio} onChange={(e) => setBio(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded-lg" style={{ backgroundColor: branding.primaryColor || '#102A43' }}>
          <Plus className="w-4 h-4" /> Add Agent
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {agents.map((a) => (
          <div key={a.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-900">{a.fullName} · <span className="text-xs font-mono-num text-slate-500">{a.licenseNo}</span></div>
              <div className="text-xs text-slate-500">{a.title} · {a.city} · {a.phone}</div>
            </div>
            <button
              type="button"
              onClick={async () => { await apiFetch(`/api/admin/agents/${a.id}`, { method: 'DELETE' }); load(); }}
              className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminCustomersSection() {
  const { apiFetch } = useAuth();
  const { branding } = useBranding();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('Mogadishu');
  const [interestType, setInterestType] = useState('Buyer');
  const [budgetUsd, setBudgetUsd] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/customers');
    if (res.ok) {
      const d = (await res.json()) as { customers: Customer[] };
      setCustomers(d.customers);
    }
  }, [apiFetch]);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/customers', {
      method: 'POST',
      body: JSON.stringify({ fullName, phone, email, city, interestType, budgetUsd: Number(budgetUsd || 0) }),
    });
    if (res.ok) {
      setFullName(''); setPhone(''); setEmail(''); setBudgetUsd('');
      load();
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-slate-950">Customer Management</h2>
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 max-w-3xl">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input required placeholder="Customer Name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input required placeholder="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <input placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          <select value={interestType} onChange={(e) => setInterestType(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            <option value="Buyer">Buyer</option>
            <option value="Renter">Renter</option>
            <option value="Investor">Investor</option>
            <option value="Seller">Seller</option>
          </select>
          <input type="number" placeholder="Budget (USD)" value={budgetUsd} onChange={(e) => setBudgetUsd(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg font-mono-num" />
        </div>
        <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white rounded-lg" style={{ backgroundColor: branding.primaryColor || '#102A43' }}>
          <Plus className="w-4 h-4" /> Add Customer
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {customers.map((c) => (
          <div key={c.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-900">{c.fullName} · <span className="text-xs text-slate-500">{c.interestType}</span></div>
              <div className="text-xs text-slate-500 font-mono-num">{c.city} · {c.phone} · Budget: ${c.budgetUsd.toLocaleString()}</div>
            </div>
            <button
              type="button"
              onClick={async () => { await apiFetch(`/api/admin/customers/${c.id}`, { method: 'DELETE' }); load(); }}
              className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminCategoriesSection() {
  const { apiFetch } = useAuth();
  const { branding } = useBranding();
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const load = useCallback(async () => {
    const res = await apiRequest('/api/catalog/meta');
    if (res.ok) {
      const d = (await res.json()) as { categories: CategoryItem[] };
      setCategories(d.categories);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/categories', { method: 'POST', body: JSON.stringify({ name, description }) });
    if (res.ok) { setName(''); setDescription(''); load(); }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h2 className="text-xl font-display font-bold text-slate-950">Property Categories</h2>
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-3">
        <input required placeholder="Category Name" value={name} onChange={(e) => setName(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <input placeholder="Description" value={description} onChange={(e) => setDescription(e.target.value)} className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <button type="submit" className="px-4 py-2 text-sm font-semibold text-white rounded-lg" style={{ backgroundColor: branding.primaryColor || '#102A43' }}>Add</button>
      </form>
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {categories.map((c) => (
          <div key={c.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-900">{c.name}</div>
              <div className="text-xs text-slate-500">{c.description}</div>
            </div>
            <button type="button" onClick={async () => { await apiFetch(`/api/admin/categories/${c.id}`, { method: 'DELETE' }); load(); }} className="p-2 text-red-600 hover:bg-red-50 rounded-lg">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminLocationsSection() {
  const { apiFetch } = useAuth();
  const { branding } = useBranding();
  const [locations, setLocations] = useState<LocationItem[]>([]);
  const [city, setCity] = useState('');
  const [districts, setDistricts] = useState('');

  const load = useCallback(async () => {
    const res = await apiRequest('/api/catalog/meta');
    if (res.ok) {
      const d = (await res.json()) as { locations: LocationItem[] };
      setLocations(d.locations);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/locations', {
      method: 'POST',
      body: JSON.stringify({ city, districts: districts.split(',').map((s) => s.trim()).filter(Boolean) }),
    });
    if (res.ok) { setCity(''); setDistricts(''); load(); }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h2 className="text-xl font-display font-bold text-slate-950">Locations (Somalia Cities & Districts)</h2>
      <form onSubmit={handleAdd} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-3">
        <input required placeholder="City (e.g., Berbera)" value={city} onChange={(e) => setCity(e.target.value)} className="px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <input placeholder="Districts (comma-separated)" value={districts} onChange={(e) => setDistricts(e.target.value)} className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        <button type="submit" className="px-4 py-2 text-sm font-semibold text-white rounded-lg" style={{ backgroundColor: branding.primaryColor || '#102A43' }}>Save City</button>
      </form>
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {locations.map((l) => (
          <div key={l.id} className="p-4 flex items-center justify-between gap-4">
            <div>
              <div className="font-semibold text-slate-900">{l.city}</div>
              <div className="text-xs text-slate-500">{l.districts.join(' · ')}</div>
            </div>
            <button type="button" onClick={async () => { await apiFetch(`/api/admin/locations/${l.id}`, { method: 'DELETE' }); load(); }} className="p-2 text-red-600 hover:bg-red-50 rounded-lg">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminInquiriesSection() {
  const { apiFetch } = useAuth();
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/inquiries');
    if (res.ok) {
      const d = (await res.json()) as { inquiries: Inquiry[] };
      setInquiries(d.inquiries);
    }
  }, [apiFetch]);

  useEffect(() => { load(); }, [load]);

  const updateStatus = async (id: string, status: Inquiry['status']) => {
    await apiFetch(`/api/admin/inquiries/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    load();
  };

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-slate-950">Property Inquiries</h2>
      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {inquiries.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No inquiries yet.</p>
        ) : (
          inquiries.map((inq) => (
            <div key={inq.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-900">
                  {inq.senderName} · <span className="font-mono-num text-xs text-slate-600">{inq.senderPhone}</span>
                </div>
                <div className="text-xs text-slate-500">{inq.propertyTitle}</div>
                <p className="text-sm text-slate-700 pt-1">{inq.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <select
                  value={inq.status}
                  onChange={(e) => updateStatus(inq.id, e.target.value as Inquiry['status'])}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="New">New</option>
                  <option value="Contacted">Contacted</option>
                  <option value="Closed">Closed</option>
                </select>
                <button
                  type="button"
                  onClick={async () => { await apiFetch(`/api/admin/inquiries/${inq.id}`, { method: 'DELETE' }); load(); }}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function AdminGeneralSettingsSection() {
  const { general, branding, applyLocalSettings } = useBranding();
  const { apiFetch } = useAuth();
  const [form, setForm] = useState<GeneralConfig>(general);
  const [saved, setSaved] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const res = await apiFetch('/api/admin/settings/general', {
      method: 'PUT',
      body: JSON.stringify(form),
    });
    if (res.ok) {
      applyLocalSettings('general', form);
      setSaved(true);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-3xl">
      <div>
        <h2 className="text-xl font-display font-bold text-slate-950">Website & General Settings</h2>
        <p className="text-sm text-slate-600">Configure default currency, language, contact channels, and social media links.</p>
      </div>

      {saved && (
        <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <Check className="w-4 h-4" />
          Website settings saved persistently.
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Default Currency</label>
            <select value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value as 'USD' | 'SOS' })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
              <option value="USD">USD ($)</option>
              <option value="SOS">Somali Shilling (SOS)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Default Language</label>
            <select value={form.defaultLanguage} onChange={(e) => setForm({ ...form, defaultLanguage: e.target.value as 'so' | 'en' })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
              <option value="so">Somali (Soomaali)</option>
              <option value="en">English</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Contact Phone</label>
            <input type="text" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">WhatsApp Number</label>
            <input type="text" value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Office Address</label>
            <input type="text" value={form.officeAddress} onChange={(e) => setForm({ ...form, officeAddress: e.target.value })} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
          </div>
        </div>
      </div>

      <button type="submit" className="px-6 py-2.5 text-sm font-semibold text-white rounded-lg" style={{ backgroundColor: branding.primaryColor || '#102A43' }}>
        Save General Settings
      </button>
    </form>
  );
}

export function AdminSecuritySection() {
  const { user, apiFetch, updateLocalUser } = useAuth();
  const { branding } = useBranding();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState(user?.username || '');
  const [newPassword, setNewPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    const res = await apiFetch('/api/admin/security', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newUsername, newPassword }),
    });
    const d = (await res.json()) as { token?: string; user?: NonNullable<typeof user>; error?: string };
    if (!res.ok || !d.user || !d.token) {
      setErr(d.error || 'Failed to update administrator security.');
      return;
    }
    updateLocalUser(d.user, d.token);
    setCurrentPassword('');
    setNewPassword('');
    setMsg('Administrator credentials updated and prior sessions rotated.');
  };

  const revokeAll = async () => {
    const res = await apiFetch('/api/admin/security/revoke-all', { method: 'POST' });
    if (res.ok) setMsg('All non-admin user sessions have been invalidated.');
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-xl font-display font-bold text-slate-950">Account Security & Session Control</h2>
        <p className="text-sm text-slate-600">Update the single administrator username and password, or revoke active user sessions.</p>
      </div>

      {msg && <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">{msg}</div>}
      {err && <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{err}</div>}

      <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Administrator Username</label>
          <input type="text" required value={newUsername} onChange={(e) => setNewUsername(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Current Password (required)</label>
          <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">New Password (leave blank to keep current)</label>
          <input type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        </div>
        <button type="submit" className="px-5 py-2.5 text-sm font-semibold text-white rounded-lg" style={{ backgroundColor: branding.primaryColor || '#102A43' }}>
          Update Administrator Credentials
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-xl p-6 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">Global Session Revocation</h3>
          <p className="text-xs text-slate-600">Force all normal users and agents to sign in again.</p>
        </div>
        <button type="button" onClick={revokeAll} className="px-4 py-2 text-xs font-semibold text-red-700 border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap">
          Revoke All User Sessions
        </button>
      </div>
    </div>
  );
}

export function AdminReportsSection() {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<AdminOverviewData | null>(null);

  useEffect(() => {
    apiFetch('/api/admin/overview')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AdminOverviewData | null) => setData(d));
  }, [apiFetch]);

  if (!data) return <div className="text-sm text-slate-500">Loading analytics...</div>;

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-display font-bold text-slate-950">Reports and Analytics</h2>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-display font-bold text-slate-950">Inventory by Category</h3>
          <div className="space-y-3">
            {data.breakdown.byCategory.map((item) => {
              const pct = data.stats.totalProperties > 0 ? Math.round((item.count / data.stats.totalProperties) * 100) : 0;
              return (
                <div key={item.category} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-slate-700">
                    <span>{item.category}</span>
                    <span className="font-mono-num">{item.count} ({pct}%)</span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded overflow-hidden">
                    <div className="h-full bg-slate-900" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-display font-bold text-slate-950">Approval & Listing Pipeline</h3>
          <dl className="divide-y divide-slate-100 text-sm">
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-600">Approved & Active Listings</dt>
              <dd className="font-mono-num font-semibold">{data.stats.approvedProperties}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-600">Pending Review</dt>
              <dd className="font-mono-num font-semibold">{data.stats.pendingProperties}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-600">Rejected Listings</dt>
              <dd className="font-mono-num font-semibold">{data.stats.rejectedProperties}</dd>
            </div>
            <div className="py-2.5 flex justify-between">
              <dt className="text-slate-600">Sale vs Rent Split</dt>
              <dd className="font-mono-num font-semibold">{data.stats.forSale} Sale / {data.stats.forRent} Rent</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}

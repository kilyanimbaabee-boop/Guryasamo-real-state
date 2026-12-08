import { ArrowLeft, Bookmark, Check, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PropertyCard } from '../components/PropertyCard.tsx';
import { PropertyGallery } from '../components/PropertyGallery.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { useBranding } from '../context/BrandingContext.tsx';
import { t } from '../i18n.ts';
import { navigateTo } from '../lib/router.ts';
import type { Property } from '../types.ts';

interface PropertyDetailsPageProps {
  propertyId: string;
}

export function PropertyDetailsPage({ propertyId }: PropertyDetailsPageProps) {
  const { branding, general, language } = useBranding();
  const { user, apiFetch } = useAuth();

  const [property, setProperty] = useState<Property | null>(null);
  const [similar, setSimilar] = useState<Property[]>([]);
  const [saved, setSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [senderName, setSenderName] = useState(user?.fullName || '');
  const [senderEmail, setSenderEmail] = useState(user?.email || '');
  const [senderPhone, setSenderPhone] = useState(user?.phone || '');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [inquirySent, setInquirySent] = useState(false);
  const [inquiryError, setInquiryError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setNotFound(false);
    setInquirySent(false);

    apiFetch(`/api/properties/${propertyId}`)
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const data = (await res.json()) as { property: Property; similar: Property[] };
        setProperty(data.property);
        setSimilar(data.similar || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [propertyId, apiFetch]);

  useEffect(() => {
    if (!user) return;
    apiFetch('/api/saved-properties')
      .then((r) => (r.ok ? r.json() : { properties: [] }))
      .then((d: { properties: Property[] }) => {
        setSaved(d.properties.some((p) => p.id === propertyId));
      })
      .catch(() => {});
  }, [user, propertyId, apiFetch]);

  const handleToggleSave = async () => {
    if (!user) {
      navigateTo('/login');
      return;
    }
    const res = await apiFetch(`/api/saved-properties/${propertyId}`, {
      method: saved ? 'DELETE' : 'POST',
    });
    if (res.ok) setSaved((s) => !s);
  };

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setInquiryError('');
    setSending(true);
    try {
      const res = await apiFetch('/api/inquiries', {
        method: 'POST',
        body: JSON.stringify({
          propertyId,
          senderName: senderName.trim(),
          senderEmail: senderEmail.trim(),
          senderPhone: senderPhone.trim(),
          message: message.trim(),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to submit inquiry.');
      setInquirySent(true);
      setMessage('');
    } catch (err) {
      setInquiryError(err instanceof Error ? err.message : 'Unable to send inquiry.');
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="h-[460px] bg-slate-100 rounded-xl border border-slate-200" />
      </div>
    );
  }

  if (notFound || !property) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-display font-bold text-slate-950">Property Not Found</h1>
        <p className="text-sm text-slate-600">This listing may have been removed or is no longer available.</p>
        <button
          type="button"
          onClick={() => navigateTo('/properties')}
          className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg"
        >
          Browse Available Properties
        </button>
      </div>
    );
  }

  const formattedPrice = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: property.currency === 'SOS' ? 'SOS' : 'USD',
    maximumFractionDigits: 0,
  }).format(property.price);

  const contactPhone = property.agent?.phone || property.ownerPhone || general.contactPhone;
  const whatsappDigits = (property.agent?.whatsapp || general.whatsappNumber).replace(/\D/g, '');
  const whatsappText = encodeURIComponent(
    `Hello, I am interested in ${property.title} (${property.propertyCode}) listed on ${branding.systemName}.`
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      <div>
        <button
          type="button"
          onClick={() => navigateTo('/properties')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-950"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Properties
        </button>
      </div>

      {/* Main layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-8">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
              <span>{property.category}</span>
              <span aria-hidden="true">·</span>
              <span>{property.listingType === 'Sale' ? t(language, 'forSale') : t(language, 'forRent')}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{property.propertyCode}</span>
              <span aria-hidden="true">·</span>
              <span>{property.status}</span>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <h1 className="text-3xl font-display font-bold text-slate-950">{property.title}</h1>
              <div className="text-2xl sm:text-3xl font-display font-bold font-mono-num text-slate-950 shrink-0">
                {formattedPrice}
                {property.listingType === 'Rent' && (
                  <span className="text-sm font-normal text-slate-500 ml-1">/ mo</span>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <p className="inline-flex items-center gap-1.5 text-sm text-slate-600">
                <MapPin className="w-4 h-4 text-slate-500" />
                <span>
                  {property.address ? `${property.address}, ` : ''}
                  {property.district}, {property.city}
                </span>
              </p>

              <button
                type="button"
                onClick={handleToggleSave}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border rounded-lg transition-colors ${
                  saved
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" fill={saved ? 'currentColor' : 'none'} />
                {saved ? 'Saved' : 'Save Property'}
              </button>
            </div>
          </div>

          <PropertyGallery images={property.images} title={property.title} />

          {/* Specifications */}
          <div className="border-t border-slate-200 pt-6 space-y-4">
            <h2 className="text-xl font-display font-bold text-slate-950">Property Specifications</h2>
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-5 bg-slate-50 border border-slate-200 rounded-xl">
              <div>
                <dt className="text-xs text-slate-500">Property ID</dt>
                <dd className="text-sm font-semibold font-mono-num text-slate-900 mt-1">{property.propertyCode}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Size</dt>
                <dd className="text-sm font-semibold font-mono-num text-slate-900 mt-1">{property.sizeSqm} m²</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Bedrooms</dt>
                <dd className="text-sm font-semibold font-mono-num text-slate-900 mt-1">{property.bedrooms}</dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Bathrooms</dt>
                <dd className="text-sm font-semibold font-mono-num text-slate-900 mt-1">{property.bathrooms}</dd>
              </div>
            </dl>
          </div>

          {/* Description */}
          <div className="border-t border-slate-200 pt-6 space-y-3">
            <h2 className="text-xl font-display font-bold text-slate-950">Description</h2>
            <p className="text-base text-slate-700 leading-relaxed whitespace-pre-line">
              {property.description}
            </p>
          </div>

          {/* Facilities */}
          {property.facilities.length > 0 && (
            <div className="border-t border-slate-200 pt-6 space-y-3">
              <h2 className="text-xl font-display font-bold text-slate-950">Facilities & Amenities</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {property.facilities.map((fac) => (
                  <div key={fac} className="flex items-center gap-2 text-sm text-slate-700 py-1">
                    <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{fac}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Agent & Inquiry */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="space-y-1">
              <div className="text-xs font-medium text-slate-500">Listing Representative</div>
              <h2 className="text-lg font-display font-bold text-slate-950">
                {property.agent?.fullName || property.ownerName || branding.systemName}
              </h2>
              <p className="text-xs text-slate-600">
                {property.agent?.title || 'Verified Property Representative'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <a
                href={`tel:${contactPhone}`}
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-semibold text-white rounded-lg min-h-[42px]"
                style={{ backgroundColor: branding.primaryColor || '#102A43' }}
              >
                <Phone className="w-4 h-4" />
                <span>{t(language, 'callAgent')}</span>
              </a>
              <a
                href={`https://wa.me/${whatsappDigits}?text=${whatsappText}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg min-h-[42px]"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-lg font-display font-bold text-slate-950">
              {t(language, 'inquiryTitle')}
            </h2>

            {inquirySent && (
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
                Your inquiry has been submitted. Our advisor will reach out promptly.
              </div>
            )}
            {inquiryError && (
              <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                {inquiryError}
              </div>
            )}

            <form onSubmit={handleInquiry} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Phone Number</label>
                <input
                  type="tel"
                  required
                  value={senderPhone}
                  onChange={(e) => setSenderPhone(e.target.value)}
                  placeholder="+252 61 ..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Email (optional)</label>
                <input
                  type="email"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  placeholder="you@example.so"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Message</label>
                <textarea
                  rows={3}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={`I would like to schedule a viewing for ${property.propertyCode}...`}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                disabled={sending}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white rounded-lg min-h-[42px] disabled:opacity-50"
                style={{ backgroundColor: branding.primaryColor || '#102A43' }}
              >
                {sending ? 'Sending...' : t(language, 'sendInquiry')}
              </button>
            </form>
          </div>
        </aside>
      </div>

      {/* Similar Properties */}
      {similar.length > 0 && (
        <section className="border-t border-slate-200 pt-10 space-y-6">
          <h2 className="text-2xl font-display font-bold text-slate-950">
            {t(language, 'similarProps')}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {similar.map((item) => (
              <PropertyCard key={item.id} property={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

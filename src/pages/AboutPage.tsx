import { useBranding } from '../context/BrandingContext.tsx';
import { navigateTo } from '../lib/router.ts';

export function AboutPage() {
  const { branding, general } = useBranding();

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-12">
      <div className="space-y-4 border-b border-slate-200 pb-8">
        <p className="text-xs font-semibold text-slate-500">About {branding.systemName}</p>
        <h1 className="text-3xl sm:text-4xl font-display font-bold text-slate-950">
          Trusted Property Infrastructure Across Somalia
        </h1>
        <p className="text-base text-slate-600 max-w-3xl leading-relaxed">
          {branding.systemName} connects Somali homeowners, commercial developers, diaspora buyers, NGOs, and corporate tenants through verified listings, transparent documentation, and licensed local advisors.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 bg-white border border-slate-200 rounded-xl space-y-2">
          <div className="text-xs font-mono-num text-slate-400">01</div>
          <h2 className="text-lg font-display font-bold text-slate-950">Verified Land & Deeds</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Every property submitted to our platform goes through administrative review to confirm ownership records, location boundaries, and accurate pricing.
          </p>
        </div>
        <div className="p-6 bg-white border border-slate-200 rounded-xl space-y-2">
          <div className="text-xs font-mono-num text-slate-400">02</div>
          <h2 className="text-lg font-display font-bold text-slate-950">Nationwide Coverage</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Active representation across Mogadishu, Hargeisa, Garowe, Galkayo, Bosaso, Kismayo, Baidoa, and Beledweyne.
          </p>
        </div>
        <div className="p-6 bg-white border border-slate-200 rounded-xl space-y-2">
          <div className="text-xs font-mono-num text-slate-400">03</div>
          <h2 className="text-lg font-display font-bold text-slate-950">Diaspora & Corporate Advisory</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Dedicated support for overseas Somali investors, commercial leases, logistics depots, and diplomatic compounds.
          </p>
        </div>
      </div>

      <div className="p-8 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div className="space-y-1">
          <h2 className="text-xl font-display font-bold text-slate-950">Visit Our Head Office</h2>
          <p className="text-sm text-slate-600">{general.officeAddress}</p>
        </div>
        <button
          type="button"
          onClick={() => navigateTo('/contact')}
          className="px-5 py-2.5 text-sm font-semibold text-white rounded-lg whitespace-nowrap"
          style={{ backgroundColor: branding.primaryColor || '#102A43' }}
        >
          Contact Our Team
        </button>
      </div>
    </div>
  );
}

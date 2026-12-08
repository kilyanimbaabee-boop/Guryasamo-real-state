import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useBranding } from '../context/BrandingContext.tsx';
import { apiRequest } from '../lib/apiClient.ts';
import { resolveAssetUrl } from '../lib/assets.ts';
import type { Agent } from '../types.ts';

export function AgentsPage() {
  const { branding } = useBranding();
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/catalog/meta')
      .then((r) => (r.ok ? r.json() : { agents: [] }))
      .then((d: { agents: Agent[] }) => setAgents(d.agents || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
      <div className="max-w-2xl space-y-2">
        <h1 className="text-3xl font-display font-bold text-slate-950">Licensed Real Estate Advisors</h1>
        <p className="text-sm text-slate-600">
          Speak directly with verified Somali real estate specialists for residential, diaspora, and commercial property acquisitions.
        </p>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-72 bg-slate-100 rounded-xl border border-slate-200" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {agents.map((agent) => (
            <div key={agent.id} className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5">
              <div className="space-y-4">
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
                    <h2 className="text-lg font-display font-bold text-slate-950">{agent.fullName}</h2>
                    <p className="text-xs text-slate-600">{agent.title}</p>
                    <p className="text-xs text-slate-500 mt-1 inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {agent.city} · {agent.licenseNo}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-slate-600 leading-relaxed">{agent.bio}</p>
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-2.5 text-sm">
                <a
                  href={`mailto:${agent.email}`}
                  className="flex items-center gap-2 text-slate-700 hover:text-slate-950"
                >
                  <Mail className="w-4 h-4 text-slate-400" />
                  <span>{agent.email}</span>
                </a>
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <a
                    href={`tel:${agent.phone}`}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white rounded-lg min-h-[40px]"
                    style={{ backgroundColor: branding.primaryColor || '#102A43' }}
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Call
                  </a>
                  <a
                    href={`https://wa.me/${agent.whatsapp}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg min-h-[40px]"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

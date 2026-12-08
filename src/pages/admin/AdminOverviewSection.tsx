import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext.tsx';
import type { AdminOverviewData } from '../../types.ts';

export function AdminOverviewSection() {
  const { apiFetch } = useAuth();
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch('/api/admin/overview')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AdminOverviewData | null) => setData(d))
      .finally(() => setLoading(false));
  }, [apiFetch]);

  if (loading || !data) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
          <div key={n} className="h-24 bg-white border border-slate-200 rounded-xl" />
        ))}
      </div>
    );
  }

  const kpis = [
    { label: 'Total Properties', value: data.stats.totalProperties },
    { label: 'Total Users', value: data.stats.totalUsers },
    { label: 'Total Agents', value: data.stats.totalAgents },
    { label: 'Total Customers', value: data.stats.totalCustomers },
    { label: 'Properties for Sale', value: data.stats.forSale },
    { label: 'Properties for Rent', value: data.stats.forRent },
    { label: 'Pending Properties', value: data.stats.pendingProperties },
    { label: 'Approved Properties', value: data.stats.approvedProperties },
    { label: 'Rejected Properties', value: data.stats.rejectedProperties },
    { label: 'Total Inquiries', value: data.stats.totalInquiries },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-display font-bold text-slate-950">System Overview</h2>
        <p className="text-sm text-slate-600">Live operational metrics calculated directly from the database.</p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {kpis.map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5">
            <div className="text-xs font-medium text-slate-500">{kpi.label}</div>
            <div className="text-2xl font-display font-bold font-mono-num text-slate-950">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-display font-bold text-slate-950">Listings by City</h3>
          <div className="divide-y divide-slate-100">
            {data.breakdown.byCity.map((row) => (
              <div key={row.city} className="py-2.5 flex items-center justify-between text-sm">
                <span className="text-slate-700">{row.city}</span>
                <span className="font-mono-num font-semibold text-slate-950">{row.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-display font-bold text-slate-950">Recent Inquiries</h3>
          {data.recentInquiries.length === 0 ? (
            <p className="text-sm text-slate-500">No inquiries recorded yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recentInquiries.map((inq) => (
                <div key={inq.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 truncate">{inq.senderName}</div>
                    <div className="text-xs text-slate-500 truncate">{inq.propertyTitle}</div>
                  </div>
                  <span className="text-xs font-medium text-slate-600 shrink-0">{inq.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

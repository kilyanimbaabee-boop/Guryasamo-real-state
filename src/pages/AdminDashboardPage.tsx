import { useEffect, useState } from 'react';
import { AdminSidebar, type AdminSection } from '../components/AdminSidebar.tsx';
import { BrandingEditor } from '../components/BrandingEditor.tsx';
import { HomepageImageEditor } from '../components/HomepageImageEditor.tsx';
import { useAuth } from '../context/AuthContext.tsx';
import { navigateTo } from '../lib/router.ts';
import {
  AdminAgentsSection,
  AdminCategoriesSection,
  AdminCustomersSection,
  AdminGeneralSettingsSection,
  AdminInquiriesSection,
  AdminLocationsSection,
  AdminReportsSection,
  AdminSecuritySection,
} from './admin/AdminDirectorySections.tsx';
import { AdminOverviewSection } from './admin/AdminOverviewSection.tsx';
import { AdminPropertiesSection } from './admin/AdminPropertiesSection.tsx';
import { AdminUsersSection } from './admin/AdminUsersSection.tsx';

interface AdminDashboardPageProps {
  initialSection?: AdminSection;
}

export function AdminDashboardPage({ initialSection = 'overview' }: AdminDashboardPageProps) {
  const { user, logout } = useAuth();
  const [section, setSection] = useState<AdminSection>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      <AdminSidebar
        activeSection={section}
        onSelect={setSection}
        onLogout={async () => {
          await logout();
          navigateTo('/');
        }}
      />

      <main className="flex-1 p-5 sm:p-8 space-y-6 overflow-x-hidden">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <div className="text-xs text-slate-500">Administrator Control Center</div>
            <h1 className="text-lg font-display font-bold text-slate-950">
              Signed in as {user?.username}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => navigateTo('/')}
            className="text-xs font-semibold text-slate-700 hover:text-slate-950 underline self-start sm:self-auto"
          >
            View Public Website
          </button>
        </header>

        {section === 'overview' && <AdminOverviewSection />}
        {section === 'properties' && <AdminPropertiesSection />}
        {section === 'users' && <AdminUsersSection />}
        {section === 'agents' && <AdminAgentsSection />}
        {section === 'customers' && <AdminCustomersSection />}
        {section === 'categories' && <AdminCategoriesSection />}
        {section === 'locations' && <AdminLocationsSection />}
        {section === 'inquiries' && <AdminInquiriesSection />}
        {section === 'website-settings' && <AdminGeneralSettingsSection />}
        {section === 'logo-settings' && <BrandingEditor />}
        {section === 'homepage-settings' && <HomepageImageEditor />}
        {section === 'account-security' && <AdminSecuritySection />}
        {section === 'reports' && <AdminReportsSection />}
      </main>
    </div>
  );
}

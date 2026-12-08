import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useBranding } from '../context/BrandingContext.tsx';
import { t } from '../i18n.ts';
import { navigateTo, withBasePath } from '../lib/router.ts';
import { BrandMark } from './BrandMark.tsx';

interface NavbarProps {
  currentPath: string;
}

export function Navbar({ currentPath }: NavbarProps) {
  const { branding, language } = useBranding();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const dashboardPath = user
    ? user.role === 'ADMIN'
      ? '/admin/dashboard'
      : '/user/dashboard'
    : '/login';

  const navItems = [
    { label: t(language, 'navHome'), path: '/' },
    { label: t(language, 'navProperties'), path: '/properties' },
    { label: t(language, 'navBuy'), path: '/buy' },
    { label: t(language, 'navRent'), path: '/rent' },
    { label: t(language, 'navAgents'), path: '/agents' },
  ];

  const handleLink = (path: string) => {
    setMobileOpen(false);
    navigateTo(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand wordmark */}
        <a
          href={withBasePath('/')}
          onClick={(e) => {
            e.preventDefault();
            handleLink('/');
          }}
          className="focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 rounded"
        >
          <BrandMark />
        </a>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
          {navItems.map((item) => {
            const active = currentPath === item.path;
            return (
              <a
                key={item.path}
                href={withBasePath(item.path)}
                onClick={(e) => {
                  e.preventDefault();
                  handleLink(item.path);
                }}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                  active
                    ? 'text-slate-950 font-semibold border-slate-900'
                    : 'border-transparent hover:text-slate-950 hover:border-slate-300'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLink(dashboardPath)}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-white rounded-lg transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 min-h-[40px]"
            style={{ backgroundColor: branding.primaryColor || '#102A43' }}
          >
            {t(language, 'navDashboard')}
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 px-4 py-4 space-y-1">
          {[
            ...navItems,
            { label: t(language, 'navAbout'), path: '/about' },
            { label: t(language, 'navContact'), path: '/contact' },
          ].map((item) => (
            <button
              key={item.path}
              type="button"
              onClick={() => handleLink(item.path)}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 rounded-lg"
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => handleLink(dashboardPath)}
            className="w-full mt-2 px-4 py-2.5 text-sm font-semibold text-white rounded-lg"
            style={{ backgroundColor: branding.primaryColor || '#102A43' }}
          >
            {t(language, 'navDashboard')}
          </button>
        </div>
      )}
    </header>
  );
}

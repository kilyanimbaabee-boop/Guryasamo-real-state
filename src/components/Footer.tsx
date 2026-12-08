import { useBranding } from '../context/BrandingContext.tsx';
import { t } from '../i18n.ts';
import { navigateTo, withBasePath } from '../lib/router.ts';
import { BrandMark } from './BrandMark.tsx';

export function Footer() {
  const { branding, general, language, setLanguage } = useBranding();

  const link = (path: string, label: string) => (
    <a
      href={withBasePath(path)}
      onClick={(e) => {
        e.preventDefault();
        navigateTo(path);
      }}
      className="text-sm text-slate-300 hover:text-white transition-colors whitespace-nowrap"
    >
      {label}
    </a>
  );

  return (
    <footer
      className="text-white border-t border-slate-800"
      style={{ backgroundColor: branding.primaryColor || '#102A43' }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-white/10">
          <div className="md:col-span-2 space-y-4">
            <BrandMark inverted size="lg" />
            <p className="text-sm font-medium text-amber-300">{branding.tagline}</p>
            <p className="text-sm text-slate-300 max-w-md leading-relaxed">
              {branding.footerText}
            </p>
            <div className="pt-2 flex items-center gap-2">
              <span className="text-xs text-slate-400">Language:</span>
              <button
                type="button"
                onClick={() => setLanguage('so')}
                className={`px-2.5 py-1 text-xs rounded transition-colors ${
                  language === 'so' ? 'bg-white text-slate-900 font-semibold' : 'text-slate-300 hover:text-white border border-white/20'
                }`}
              >
                Soomaali
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-2.5 py-1 text-xs rounded transition-colors ${
                  language === 'en' ? 'bg-white text-slate-900 font-semibold' : 'text-slate-300 hover:text-white border border-white/20'
                }`}
              >
                English
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-white">Navigation</h3>
            <div className="flex flex-col space-y-2.5">
              {link('/', t(language, 'navHome'))}
              {link('/properties', t(language, 'navProperties'))}
              {link('/buy', t(language, 'navBuy'))}
              {link('/rent', t(language, 'navRent'))}
              {link('/agents', t(language, 'navAgents'))}
              {link('/about', t(language, 'navAbout'))}
              {link('/contact', t(language, 'navContact'))}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-white">Contact & Portals</h3>
            <div className="space-y-2 text-sm text-slate-300">
              <p>{general.officeAddress}</p>
              <p className="font-mono-num">{general.contactPhone}</p>
              <p>{general.email}</p>
            </div>
            <div className="pt-2 flex flex-col space-y-2">
              {link('/login', 'User Login & Dashboard')}
              {link('/admin/login', 'Administrator Portal')}
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
          <p>
            &copy; {new Date().getFullYear()} {branding.systemName}. All rights reserved.
          </p>
          <p>Mogadishu · Hargeisa · Garowe · Bosaso · Kismayo · Galkayo · Baidoa</p>
        </div>
      </div>
    </footer>
  );
}

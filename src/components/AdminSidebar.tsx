import {
  BarChart3,
  Building2,
  FolderTree,
  Image,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Palette,
  Settings,
  UserCheck,
  Users,
  UsersRound,
} from 'lucide-react';
import { useBranding } from '../context/BrandingContext.tsx';
import { BrandMark } from './BrandMark.tsx';

export type AdminSection =
  | 'overview'
  | 'properties'
  | 'users'
  | 'agents'
  | 'customers'
  | 'categories'
  | 'locations'
  | 'inquiries'
  | 'website-settings'
  | 'logo-settings'
  | 'homepage-settings'
  | 'account-security'
  | 'reports';

interface AdminSidebarProps {
  activeSection: AdminSection;
  onSelect: (section: AdminSection) => void;
  onLogout: () => void;
}

const ITEMS: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'properties', label: 'Property Management', icon: Building2 },
  { id: 'users', label: 'User Management', icon: Users },
  { id: 'agents', label: 'Agent Management', icon: UserCheck },
  { id: 'customers', label: 'Customer Management', icon: UsersRound },
  { id: 'categories', label: 'Property Categories', icon: FolderTree },
  { id: 'locations', label: 'Locations', icon: MapPin },
  { id: 'inquiries', label: 'Property Inquiries', icon: MessageSquare },
  { id: 'website-settings', label: 'Website Settings', icon: Settings },
  { id: 'logo-settings', label: 'Logo Settings', icon: Palette },
  { id: 'homepage-settings', label: 'Homepage Settings', icon: Image },
  { id: 'account-security', label: 'Account Security', icon: Lock },
  { id: 'reports', label: 'Reports and Analytics', icon: BarChart3 },
];

export function AdminSidebar({ activeSection, onSelect, onLogout }: AdminSidebarProps) {
  const { branding } = useBranding();

  return (
    <aside className="w-full lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
      <div className="p-5 border-b border-slate-200 flex items-center justify-between">
        <BrandMark size="sm" />
        <span className="text-xs font-medium text-slate-500">Admin</span>
      </div>

      <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible flex-1">
        {ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 text-left ${
                active ? 'text-white' : 'text-slate-700 hover:bg-slate-100'
              }`}
              style={active ? { backgroundColor: branding.primaryColor || '#102A43' } : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200">
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

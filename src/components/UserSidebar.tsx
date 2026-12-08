import { Bookmark, Building2, LogOut, MessageSquare, PlusCircle, Search, Settings, User as UserIcon } from 'lucide-react';
import { useBranding } from '../context/BrandingContext.tsx';
import { BrandMark } from './BrandMark.tsx';

export type UserSection = 'overview' | 'search' | 'saved' | 'submit' | 'inquiries' | 'settings';

interface UserSidebarProps {
  activeSection: UserSection;
  onSelect: (section: UserSection) => void;
  onLogout: () => void;
  username: string;
}

const ITEMS: { id: UserSection; label: string; icon: typeof Building2 }[] = [
  { id: 'overview', label: 'Available Properties', icon: Building2 },
  { id: 'search', label: 'Property Search', icon: Search },
  { id: 'saved', label: 'Saved Properties', icon: Bookmark },
  { id: 'submit', label: 'Submit Listing', icon: PlusCircle },
  { id: 'inquiries', label: 'Property Inquiries', icon: MessageSquare },
  { id: 'settings', label: 'Profile & Security', icon: Settings },
];

export function UserSidebar({ activeSection, onSelect, onLogout, username }: UserSidebarProps) {
  const { branding } = useBranding();

  return (
    <aside className="w-full lg:w-64 shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
      <div className="p-5 border-b border-slate-200 space-y-2">
        <BrandMark size="sm" />
        <div className="flex items-center gap-2 text-xs text-slate-600 pt-1">
          <UserIcon className="w-3.5 h-3.5" />
          <span className="truncate font-medium">{username}</span>
        </div>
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

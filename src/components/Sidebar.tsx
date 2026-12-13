import {
  Building2,
  Contact,
  LayoutGrid,
  LineChart,
  LogOut,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import type { ViewId } from '../types';

interface SidebarProps {
  activeView: ViewId;
  onNavigate: (view: ViewId) => void;
  adminName: string;
  adminRole: string;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenCatalogShortcut: () => void;
  onLogout: () => void;
}

const NAV_ITEMS: { id: ViewId; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'property-portfolio', label: 'Properties', icon: Building2 },
  { id: 'leads-crm', label: 'Leads CRM', icon: Contact },
  { id: 'ai-broker-assistant', label: 'AI Assistant', icon: Sparkles },
  { id: 'deal-analytics', label: 'Analytics', icon: LineChart },
  { id: 'agency-settings', label: 'Settings', icon: Settings },
];

export function Sidebar({
  activeView,
  onNavigate,
  adminName,
  adminRole,
  mobileOpen,
  onCloseMobile,
  onOpenCatalogShortcut: _onOpenCatalogShortcut,
  onLogout,
}: SidebarProps) {
  const handleSelect = (view: ViewId) => {
    onNavigate(view);
    onCloseMobile();
  };

  const initials = adminName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'AA';

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-on-surface/30 backdrop-blur-xs z-40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed left-0 top-0 h-full w-64 bg-surface-container-lowest border-r border-outline-variant shadow-[0_1px_8px_rgba(15,23,42,0.04)] z-50 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col">
          {/* Brand Zone */}
          <div className="h-16 px-6 flex items-center justify-between bg-surface-container-lowest border-b border-outline-variant">
            <button
              type="button"
              onClick={() => handleSelect('overview')}
              className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-lg"
            >
              <svg
                viewBox="0 0 32 32"
                className="w-8 h-8 shrink-0"
                aria-hidden="true"
              >
                <rect width="32" height="32" rx="8" fill="#2563EB" />
                <path
                  d="M8 22V12.5L16 7.5L24 12.5V22H19.5V15.5H12.5V22H8Z"
                  fill="#ffffff"
                />
                <path d="M14.5 22V17.5H17.5V22H14.5Z" fill="#CCFBF1" />
              </svg>
              <span className="font-display text-[18px] font-bold tracking-tight text-on-surface whitespace-nowrap shrink-0">
                EstateFlow<span className="text-primary"> AI</span>
              </span>
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
              aria-label="Close navigation menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation */}
          <div className="px-4 py-4">
            <div className="text-[11px] font-semibold text-outline tracking-wide px-3 mb-2">
              Agency Workspace · Demo
            </div>
            <nav className="flex flex-col gap-1" aria-label="Primary Sidebar">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => handleSelect(item.id)}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-lg text-[13px] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${
                      isActive
                        ? 'bg-primary text-on-primary font-bold shadow-[0_1px_3px_0_rgba(15,23,42,0.08)]'
                        : 'font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={isActive ? 2.2 : 1.8} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>

        {/* Bottom Neutral Demo Admin Card */}
        <div className="p-4 bg-surface-container-low border-t border-outline-variant">
          <div className="bg-surface-container-lowest p-2.5 rounded-lg border border-outline-variant shadow-[0_1px_3px_0_rgba(15,23,42,0.03)] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => handleSelect('agency-settings')}
              className="flex items-center gap-2.5 min-w-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-md"
            >
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-display font-bold text-[12px] flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <div className="text-[13px] font-semibold text-on-surface truncate">
                  {adminName}
                </div>
                <div className="text-[11px] font-medium text-secondary truncate">
                  {adminRole}
                </div>
              </div>
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className="p-1.5 rounded-md text-on-surface-variant hover:text-error hover:bg-error/10 transition-colors shrink-0"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

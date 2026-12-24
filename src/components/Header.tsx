import { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  CheckCheck,
  ChevronRight,
  HelpCircle,
  Menu,
  Search,
  User,
  X,
} from 'lucide-react';
import type { Lead, NotificationItem, Property, ViewId } from '../types';

interface HeaderProps {
  activeView: ViewId;
  onNavigate: (view: ViewId) => void;
  adminName: string;
  properties: Property[];
  leads: Lead[];
  notifications: NotificationItem[];
  onMarkAllRead: () => void;
  onSelectNotification: (item: NotificationItem) => void;
  onSelectProperty: (property: Property) => void;
  onSelectLead: (lead: Lead) => void;
  onOpenMobileMenu: () => void;
  onOpenHelp: () => void;
}

const VIEW_LABELS: Record<ViewId, string> = {
  overview: 'Overview',
  'property-portfolio': 'Properties',
  'leads-crm': 'Leads CRM',
  'ai-broker-assistant': 'AI Assistant',
  'deal-analytics': 'Analytics',
  'agency-settings': 'Settings',
};

export function Header({
  activeView,
  onNavigate,
  adminName,
  properties,
  leads,
  notifications,
  onMarkAllRead,
  onSelectNotification,
  onSelectProperty,
  onSelectLead,
  onOpenMobileMenu,
  onOpenHelp,
}: HeaderProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const unreadCount = notifications.filter((n) => n.unread).length;

  const initials =
    adminName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'AA';

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { properties: [], leads: [] };
    return {
      properties: properties
        .filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.mlsId.toLowerCase().includes(q) ||
            p.zone.toLowerCase().includes(q)
        )
        .slice(0, 4),
      leads: leads
        .filter(
          (l) =>
            l.name.toLowerCase().includes(q) ||
            l.targetAsset.toLowerCase().includes(q) ||
            l.zone.toLowerCase().includes(q) ||
            l.email.toLowerCase().includes(q)
        )
        .slice(0, 4),
    };
  }, [searchQuery, properties, leads]);

  const hasResults =
    searchResults.properties.length > 0 || searchResults.leads.length > 0;

  return (
    <header className="fixed top-0 left-0 lg:left-64 right-0 h-16 bg-surface-container-lowest/95 backdrop-blur-xl border-b border-outline-variant shadow-[0_1px_8px_rgba(15,23,42,0.03)] z-40 flex items-center justify-between gap-4 px-4 sm:px-6">
      {/* Left: Mobile toggle + Breadcrumb + Global Search */}
      <div className="flex items-center gap-3 flex-1 max-w-2xl min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low shrink-0"
          aria-label="Open navigation menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <nav
          aria-label="Breadcrumb"
          className="hidden sm:flex items-center gap-1.5 text-[13px] text-on-surface-variant whitespace-nowrap shrink-0"
        >
          <button
            type="button"
            onClick={() => onNavigate('overview')}
            className="hover:text-primary transition-colors"
          >
            EstateFlow AI
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-outline" />
          <span className="text-on-surface font-medium">
            {VIEW_LABELS[activeView]}
          </span>
        </nav>

        {/* Global Search */}
        <div className="relative flex-1 min-w-0 sm:ml-4">
          <Search className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search listings, IDs, buyers, or Karachi zones..."
            className="w-full h-9 pl-9 pr-8 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                searchInputRef.current?.focus();
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Live Search Results Dropdown */}
          {searchFocused && searchQuery.trim().length > 0 && (
            <div className="absolute left-0 right-0 top-11 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-lg p-2 z-50 max-h-80 overflow-y-auto">
              {!hasResults ? (
                <div className="px-3 py-4 text-center text-[13px] text-on-surface-variant">
                  No matching properties or leads found for "{searchQuery}".
                </div>
              ) : (
                <div className="space-y-2">
                  {searchResults.properties.length > 0 && (
                    <div>
                      <div className="px-2.5 py-1 text-[11px] font-semibold text-outline">
                        Properties
                      </div>
                      {searchResults.properties.map((prop) => (
                        <button
                          key={prop.id}
                          type="button"
                          onMouseDown={() => {
                            onSelectProperty(prop);
                            setSearchQuery('');
                          }}
                          className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left hover:bg-surface-container-low transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Building2 className="w-4 h-4 text-primary shrink-0" />
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium text-on-surface truncate">
                                {prop.title}
                              </div>
                              <div className="text-[11px] font-mono text-outline">
                                {prop.mlsId} · {prop.zone}
                              </div>
                            </div>
                          </div>
                          <span className="text-[12px] font-mono font-semibold text-primary shrink-0 tabular-nums">
                            {prop.priceLabel}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.leads.length > 0 && (
                    <div>
                      <div className="px-2.5 py-1 text-[11px] font-semibold text-outline">
                        Leads CRM
                      </div>
                      {searchResults.leads.map((lead) => (
                        <button
                          key={lead.id}
                          type="button"
                          onMouseDown={() => {
                            onSelectLead(lead);
                            setSearchQuery('');
                          }}
                          className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-left hover:bg-surface-container-low transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <User className="w-4 h-4 text-secondary shrink-0" />
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium text-on-surface truncate">
                                {lead.name}
                              </div>
                              <div className="text-[11px] text-outline truncate">
                                {lead.targetAsset} · {lead.status}
                              </div>
                            </div>
                          </div>
                          <span className="text-[12px] font-mono font-semibold text-secondary shrink-0 tabular-nums">
                            {lead.budgetLabel}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right: Live Alerts, Help, Profile */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="relative">
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative p-2 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
            aria-label={`Notifications (${unreadCount} unread)`}
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-error" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 top-12 w-80 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xl p-3 z-50">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-outline-variant">
                <span className="text-[13px] font-semibold text-on-surface">
                  Alerts &amp; Activity ({unreadCount})
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllRead}
                    className="inline-flex items-center gap-1 text-[12px] font-medium text-primary hover:underline"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark all read</span>
                  </button>
                )}
              </div>
              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="px-2.5 py-6 text-center text-[12px] text-on-surface-variant">
                    You&apos;re all caught up. Overdue follow-ups, high-match leads, and recent activity appear here.
                  </div>
                ) : (
                  notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onSelectNotification(item);
                        setNotifOpen(false);
                      }}
                      className={`w-full text-left p-2.5 rounded-lg transition-colors border ${
                        item.unread
                          ? item.severity === 'alert'
                            ? 'bg-error/5 border-error/20 hover:bg-error/10'
                            : 'bg-surface-container-low border-transparent hover:bg-surface-container/60'
                          : 'border-transparent hover:bg-surface-container-low/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[12px] font-semibold truncate ${
                            item.severity === 'alert'
                              ? 'text-error'
                              : 'text-on-surface'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="text-[11px] font-mono text-outline shrink-0 tabular-nums">
                          {item.timeAgo}
                        </span>
                      </div>
                      <p className="text-[12px] text-on-surface-variant mt-0.5 line-clamp-2">
                        {item.detail}
                      </p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenHelp}
          className="p-2 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
          aria-label="Platform Guide"
          title="Platform Guide"
        >
          <HelpCircle className="w-[18px] h-[18px]" />
        </button>

        <div className="h-6 w-px bg-outline-variant" />

        <button
          type="button"
          onClick={() => onNavigate('agency-settings')}
          className="flex items-center gap-2.5 rounded-lg py-1 px-1.5 hover:bg-surface-container-low transition-colors text-left"
        >
          <div className="w-8 h-8 rounded-full bg-primary/10 text-primary font-display font-bold text-[12px] flex items-center justify-center shrink-0">
            {initials}
          </div>
          <div className="hidden md:block">
            <div className="text-[13px] font-medium text-on-surface leading-tight whitespace-nowrap">
              {adminName}
            </div>
            <div className="text-[11px] font-medium text-outline leading-tight whitespace-nowrap">
              Karachi Workspace
            </div>
          </div>
        </button>
      </div>
    </header>
  );
}

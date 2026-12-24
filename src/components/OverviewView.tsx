import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Home,
  KeyRound,
  MapPin,
  MessageSquare,
  Phone,
  PieChart,
  Plus,
  ScanText,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import type {
  ActivityEvent,
  Lead,
  LeadStatus,
  Property,
  TrendPeriod,
  ViewId,
} from '../types';
import { getFollowUpState } from '../utils/followUp';
import { PropertyImage } from './PropertyImage';

interface OverviewViewProps {
  adminName: string;
  properties: Property[];
  leads: Lead[];
  activities: ActivityEvent[];
  onNavigate: (view: ViewId) => void;
  onOpenAddListing: () => void;
  onOpenExport: () => void;
  onSelectLead: (lead: Lead) => void;
  onSelectProperty: (property: Property) => void;
  onQuickAction: (type: 'whatsapp' | 'call', lead: Lead) => void;
  onFilterCrmByStatus: (status: LeadStatus | 'All' | 'Overdue') => void;
}

function buildPolyline(values: number[], width: number, height: number, maxVal: number) {
  const padX = 28;
  const usableW = width - padX * 2;
  const bottomY = height - 20;
  const topY = 24;
  const usableH = bottomY - topY;

  return values.map((val, idx) => {
    const x =
      values.length === 1
        ? padX + usableW / 2
        : padX + (idx / (values.length - 1)) * usableW;
    const y = bottomY - (val / maxVal) * usableH;
    return { x: Math.round(x), y: Math.round(y), val };
  });
}

function buildLiveTrendSeries(leads: Lead[], period: TrendPeriod) {
  const now = new Date();
  const buckets: { label: string; startMs: number; endMs: number }[] = [];

  if (period === 'weeks') {
    for (let i = 5; i >= 0; i -= 1) {
      const end = new Date(now);
      end.setHours(23, 59, 59, 999);
      end.setDate(end.getDate() - i * 7);
      const start = new Date(end);
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() - 6);
      buckets.push({
        label: start.toLocaleDateString('en-PK', { day: 'numeric', month: 'short' }),
        startMs: start.getTime(),
        endMs: end.getTime(),
      });
    }
  } else {
    for (let i = 5; i >= 0; i -= 1) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1, 0, 0, 0, 0);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
      buckets.push({
        label: start.toLocaleDateString('en-PK', { month: 'short' }),
        startMs: start.getTime(),
        endMs: end.getTime(),
      });
    }
  }

  const totalCounts = buckets.map(() => 0);
  const qualifiedCounts = buckets.map(() => 0);

  for (const lead of leads) {
    const ts = typeof lead.createdAtMs === 'number' ? lead.createdAtMs : now.getTime();
    const idx = buckets.findIndex((b) => ts >= b.startMs && ts <= b.endMs);
    if (idx !== -1) {
      totalCounts[idx] += 1;
      if (lead.status === 'Qualified' || lead.status === 'Closed') {
        qualifiedCounts[idx] += 1;
      }
    }
  }

  return {
    labels: buckets.map((b) => b.label),
    webLeads: totalCounts,
    whatsappLeads: qualifiedCounts,
    caption:
      period === 'weeks'
        ? 'Live lead creation trend over the past 6 weeks from Cloud Firestore'
        : 'Live lead creation trend over the past 6 months from Cloud Firestore',
  };
}

export function OverviewView({
  adminName,
  properties,
  leads,
  activities,
  onNavigate,
  onOpenAddListing,
  onOpenExport,
  onSelectLead,
  onSelectProperty,
  onQuickAction,
  onFilterCrmByStatus,
}: OverviewViewProps) {
  const [trendPeriod, setTrendPeriod] = useState<TrendPeriod>('weeks');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [hoveredSegment, setHoveredSegment] = useState<LeadStatus | null>(null);

  // All KPI values calculated strictly from live Firestore records
  const totalPropertiesCount = properties.length;
  const activeListingsCount = properties.filter((p) => p.status === 'Active').length;
  const offerListingsCount = properties.filter(
    (p) => p.status === 'Under Offer' || p.status === 'Pending Offer'
  ).length;
  const soldListingsCount = properties.filter((p) => p.status === 'Sold').length;
  const totalAskingCr = properties.reduce((acc, p) => acc + p.pricePkrCr, 0);

  const totalLeadsCount = leads.length;
  const qualifiedCount = leads.filter((l) => l.status === 'Qualified').length;
  const contactedCount = leads.filter((l) => l.status === 'Contacted').length;
  const newCount = leads.filter((l) => l.status === 'New').length;
  const closedCount = leads.filter((l) => l.status === 'Closed').length;
  const overdueLeadsCount = leads.filter(
    (l) => getFollowUpState(l.followUpDate, l.status).tone === 'overdue'
  ).length;

  const qualifiedRate =
    totalLeadsCount > 0 ? Math.round((qualifiedCount / totalLeadsCount) * 100) : 0;

  const series = useMemo(
    () => buildLiveTrendSeries(leads, trendPeriod),
    [leads, trendPeriod]
  );
  const maxVal = Math.max(...series.webLeads, ...series.whatsappLeads, 4);
  const webPoints = useMemo(
    () => buildPolyline(series.webLeads, 720, 220, maxVal),
    [series.webLeads, maxVal]
  );
  const waPoints = useMemo(
    () => buildPolyline(series.whatsappLeads, 720, 220, maxVal),
    [series.whatsappLeads, maxVal]
  );

  const webPolylineStr = webPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const webAreaStr = `${webPoints[0]?.x ?? 28},200 ${webPolylineStr} ${
    webPoints[webPoints.length - 1]?.x ?? 692
  },200`;
  const waPolylineStr = waPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const waAreaStr = `${waPoints[0]?.x ?? 28},200 ${waPolylineStr} ${
    waPoints[waPoints.length - 1]?.x ?? 692
  },200`;

  const circumference = 301.6;
  const segments: {
    status: LeadStatus;
    label: string;
    count: number;
    pct: number;
    color: string;
    dotClass: string;
  }[] = [
    {
      status: 'Qualified',
      label: 'Qualified',
      count: qualifiedCount,
      pct: totalLeadsCount > 0 ? Math.round((qualifiedCount / totalLeadsCount) * 100) : 0,
      color: '#0f766e',
      dotClass: 'bg-secondary',
    },
    {
      status: 'Contacted',
      label: 'Contacted',
      count: contactedCount,
      pct: totalLeadsCount > 0 ? Math.round((contactedCount / totalLeadsCount) * 100) : 0,
      color: '#2563eb',
      dotClass: 'bg-primary',
    },
    {
      status: 'New',
      label: 'New',
      count: newCount,
      pct: totalLeadsCount > 0 ? Math.round((newCount / totalLeadsCount) * 100) : 0,
      color: '#d97706',
      dotClass: 'bg-amber-600',
    },
    {
      status: 'Closed',
      label: 'Closed',
      count: closedCount,
      pct: totalLeadsCount > 0 ? Math.round((closedCount / totalLeadsCount) * 100) : 0,
      color: '#16a34a',
      dotClass: 'bg-emerald-600',
    },
  ];

  let cumulativeDash = 0;
  const recentLeads = leads.slice(0, 4);
  const featuredProperties = properties.slice(0, 2);

  return (
    <div className="flex flex-col w-full gap-6">
      {/* Top Welcome & Action Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-secondary tracking-wide">
            EstateFlow AI · Karachi Workspace
          </div>
          <h1 className="font-display text-[28px] sm:text-[32px] leading-tight font-semibold text-on-surface tracking-tight">
            Welcome, {adminName}
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Manage Karachi listings, buyer pipeline stages, and server-side Gemini AI workflows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-surface-container-lowest border border-outline-variant rounded-lg shadow-xs text-on-surface-variant font-mono text-[12px] whitespace-nowrap shrink-0">
            <Calendar className="w-4 h-4 text-primary" />
            <span>Karachi Workspace (PKR)</span>
          </div>
          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-2 px-4 py-2 bg-surface-container-lowest border border-outline-variant hover:bg-surface-container-low text-on-surface rounded-lg text-[13px] font-medium shadow-xs transition-all whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4" />
            <span>Export Report</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddListing}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-tertiary text-on-primary rounded-lg text-[13px] font-semibold shadow-sm transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Listing</span>
          </button>
        </div>
      </div>

      {/* KPI Metrics Grid (Calculated Strictly from Supplied Mock Records) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Total Properties */}
        <button
          type="button"
          onClick={() => onNavigate('property-portfolio')}
          className="text-left p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div className="flex items-start justify-between w-full">
            <div>
              <span className="text-[11px] font-semibold text-outline uppercase tracking-wider">
                Total Properties
              </span>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span className="font-display text-[32px] leading-none text-on-surface font-bold tracking-tight tabular-nums">
                  {totalPropertiesCount}
                </span>
                <span className="text-[12px] font-medium text-on-surface-variant">
                  listings
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center text-primary shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-2 flex items-center justify-between gap-2 w-full text-[12px] text-on-surface-variant tabular-nums">
            <span className="truncate">Catalog Total</span>
            <span className="font-mono font-semibold text-primary whitespace-nowrap shrink-0">
              PKR {totalAskingCr.toFixed(2)} Cr
            </span>
          </div>
        </button>

        {/* Card 2: Active Listings */}
        <button
          type="button"
          onClick={() => onNavigate('property-portfolio')}
          className="text-left p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div className="flex items-start justify-between w-full">
            <div>
              <span className="text-[11px] font-semibold text-outline uppercase tracking-wider">
                Active Listings
              </span>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span className="font-display text-[32px] leading-none text-on-surface font-bold tracking-tight tabular-nums">
                  {activeListingsCount}
                </span>
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-secondary whitespace-nowrap">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Available
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center text-primary shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-2 flex items-center justify-between gap-2 text-[12px] text-on-surface-variant w-full tabular-nums">
            <span className="whitespace-nowrap">
              <strong className="text-on-surface font-semibold">
                {offerListingsCount}
              </strong>{' '}
              In Offer Stage
            </span>
            <span className="whitespace-nowrap shrink-0">
              <strong className="text-on-surface font-semibold">
                {soldListingsCount}
              </strong>{' '}
              Sold
            </span>
          </div>
        </button>

        {/* Card 3: Total Leads */}
        <button
          type="button"
          onClick={() => {
            onFilterCrmByStatus(overdueLeadsCount > 0 ? 'Overdue' : 'All');
            onNavigate('leads-crm');
          }}
          className="text-left p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div className="flex items-start justify-between w-full">
            <div>
              <span className="text-[11px] font-semibold text-outline uppercase tracking-wider">
                Total Leads
              </span>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span className="font-display text-[32px] leading-none text-on-surface font-bold tracking-tight tabular-nums">
                  {totalLeadsCount}
                </span>
                <span className="text-[12px] font-medium text-primary whitespace-nowrap">
                  in CRM
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-surface-container-low flex items-center justify-center text-primary shrink-0">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-2 flex items-center justify-between gap-2 text-[12px] w-full tabular-nums text-on-surface-variant">
            <span className="truncate">
              {newCount} New · {contactedCount} Contacted
            </span>
            {overdueLeadsCount > 0 ? (
              <span className="font-mono text-[12px] font-semibold text-error whitespace-nowrap shrink-0">
                {overdueLeadsCount} Overdue
              </span>
            ) : (
              <span className="font-mono text-[12px] font-semibold text-primary whitespace-nowrap shrink-0">
                {closedCount} Closed
              </span>
            )}
          </div>
        </button>

        {/* Card 4: Qualified Leads */}
        <button
          type="button"
          onClick={() => {
            onFilterCrmByStatus('Qualified');
            onNavigate('leads-crm');
          }}
          className="text-left p-6 bg-gradient-to-br from-surface-container-lowest via-surface-container-lowest to-secondary-container/40 border border-outline-variant rounded-xl shadow-xs flex flex-col justify-between hover:shadow-md transition-shadow"
        >
          <div className="flex items-start justify-between w-full">
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-outline uppercase tracking-wider">
                  Qualified Leads
                </span>
                <BadgeCheck className="w-3.5 h-3.5 text-secondary shrink-0" />
              </div>
              <div className="flex items-baseline gap-2.5 mt-1">
                <span className="font-display text-[32px] leading-none text-secondary font-bold tracking-tight tabular-nums">
                  {qualifiedCount}
                </span>
                <span className="font-mono text-[12px] font-semibold text-secondary tabular-nums whitespace-nowrap">
                  {qualifiedRate}% Share
                </span>
              </div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4 pt-2 flex items-center justify-between gap-2 text-[12px] w-full tabular-nums">
            <span className="text-on-surface-variant truncate">Firestore CRM</span>
            <span className="text-secondary font-semibold font-mono text-[12px] whitespace-nowrap shrink-0">
              Live Sync
            </span>
          </div>
        </button>
      </div>

      {/* Analytics Section (2:1 Split) */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
        {/* Left: Live Lead Creation Trend */}
        <div className="xl:col-span-2 p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4">
              <div>
                <h2 className="font-display text-[18px] font-semibold text-on-surface">
                  Lead Activity Trend
                </h2>
                <p className="text-[13px] text-on-surface-variant">
                  {series.caption}
                </p>
              </div>

              <div className="inline-flex items-center gap-1 self-start sm:self-auto bg-surface-container-low p-1 rounded-lg">
                {(
                  [
                    { id: 'weeks', label: '6 Weeks' },
                    { id: 'months', label: '6 Months' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setTrendPeriod(tab.id);
                      setHoveredIdx(null);
                    }}
                    className={`px-3 py-1 text-[12px] rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      trendPeriod === tab.id
                        ? 'bg-surface-container-lowest text-on-surface font-semibold shadow-xs'
                        : 'font-medium text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-5 py-2 text-[12px] text-on-surface-variant">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-primary" />
                <span>Total Created Leads</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-secondary" />
                <span>Qualified / Closed</span>
              </div>
            </div>

            {/* Interactive SVG Area Chart */}
            <div
              className="relative w-full h-60 mt-3"
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <svg
                className="w-full h-full"
                viewBox="0 0 720 220"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="gradientPrimary" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
                  </linearGradient>
                  <linearGradient id="gradientTeal" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#0F766E" stopOpacity="0.2" />
                    <stop offset="100%" stopColor="#0F766E" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                <line
                  className="stroke-surface-container-low"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                  x1="0"
                  x2="720"
                  y1="40"
                  y2="40"
                />
                <line
                  className="stroke-surface-container-low"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                  x1="0"
                  x2="720"
                  y1="95"
                  y2="95"
                />
                <line
                  className="stroke-surface-container-low"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                  x1="0"
                  x2="720"
                  y1="150"
                  y2="150"
                />
                <line
                  className="stroke-outline-variant"
                  strokeWidth="1.5"
                  x1="0"
                  x2="720"
                  y1="200"
                  y2="200"
                />

                <polygon fill="url(#gradientPrimary)" points={webAreaStr} />
                <polyline
                  fill="none"
                  points={webPolylineStr}
                  stroke="#2563EB"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="3"
                />

                <polygon fill="url(#gradientTeal)" points={waAreaStr} />
                <polyline
                  fill="none"
                  points={waPolylineStr}
                  stroke="#0F766E"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2.5"
                />

                {hoveredIdx !== null && webPoints[hoveredIdx] && (
                  <g>
                    <rect
                      x={Math.max(0, webPoints[hoveredIdx].x - 28)}
                      y="16"
                      width="56"
                      height="184"
                      rx="6"
                      fill="#2563EB"
                      opacity="0.05"
                    />
                    <line
                      x1={webPoints[hoveredIdx].x}
                      x2={webPoints[hoveredIdx].x}
                      y1="16"
                      y2="200"
                      stroke="#64748B"
                      strokeDasharray="3 3"
                      strokeWidth="1.25"
                    />
                  </g>
                )}

                {webPoints.map((pt, idx) => (
                  <g key={idx}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={hoveredIdx === idx ? 7 : 4.5}
                      fill="#ffffff"
                      stroke="#2563EB"
                      strokeWidth={hoveredIdx === idx ? 3 : 2.5}
                      className="transition-all duration-150 pointer-events-none"
                    />
                    <circle
                      cx={waPoints[idx].x}
                      cy={waPoints[idx].y}
                      r={hoveredIdx === idx ? 6.5 : 4}
                      fill="#ffffff"
                      stroke="#0F766E"
                      strokeWidth={hoveredIdx === idx ? 3 : 2.5}
                      className="transition-all duration-150 pointer-events-none"
                    />
                  </g>
                ))}

                {/* Full-column invisible hover targets for effortless inspection */}
                {webPoints.map((pt, idx) => {
                  const prevX = idx === 0 ? 0 : (webPoints[idx - 1].x + pt.x) / 2;
                  const nextX =
                    idx === webPoints.length - 1
                      ? 720
                      : (pt.x + webPoints[idx + 1].x) / 2;
                  return (
                    <rect
                      key={`hit-${idx}`}
                      x={prevX}
                      y="0"
                      width={Math.max(10, nextX - prevX)}
                      height="220"
                      fill="transparent"
                      className="cursor-crosshair"
                      onMouseEnter={() => setHoveredIdx(idx)}
                    />
                  );
                })}
              </svg>

              <div
                className={`absolute top-2 bg-surface-container-lowest/95 backdrop-blur-xs border border-outline-variant text-on-surface px-3 py-2 rounded-lg shadow-sm pointer-events-none text-[12px] tabular-nums transition-all duration-150 ${
                  hoveredIdx !== null && hoveredIdx >= 3 ? 'left-4' : 'right-4'
                }`}
              >
                {hoveredIdx !== null && webPoints[hoveredIdx] ? (
                  <div className="space-y-0.5">
                    <div className="text-[11px] font-semibold text-outline">
                      {series.labels[hoveredIdx]}
                    </div>
                    <div className="flex items-center gap-3 font-mono font-bold whitespace-nowrap">
                      <span className="text-primary">
                        Total: {webPoints[hoveredIdx].val}
                      </span>
                      <span className="text-secondary">
                        Qual: {waPoints[hoveredIdx].val}
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                    <span className="font-mono font-bold text-primary whitespace-nowrap">
                      Live Firestore Trend
                    </span>
                    <span className="block text-outline text-[11px]">
                      Hover chart columns to inspect
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-outline font-mono text-[11px] pt-3 px-1 tabular-nums">
            {series.labels.map((lbl) => (
              <span key={lbl} className="truncate">
                {lbl}
              </span>
            ))}
          </div>
        </div>

        {/* Right: Lead Status Mix Donut (Calculated from leads state) */}
        <div className="p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2">
              <div>
                <h2 className="font-display text-[18px] font-semibold text-on-surface">
                  Lead Status Mix
                </h2>
                <p className="text-[13px] text-on-surface-variant">
                  Calculated from {totalLeadsCount} Firestore records
                </p>
              </div>
              <PieChart className="w-5 h-5 text-outline" />
            </div>

            <div className="relative flex items-center justify-center my-4">
              <svg className="w-48 h-48 -rotate-90 transform" viewBox="0 0 120 120">
                <circle
                  cx="60"
                  cy="60"
                  fill="transparent"
                  r="48"
                  className="stroke-surface-container-low"
                  strokeWidth="16"
                />
                {segments.map((seg) => {
                  const dash = (seg.pct / 100) * circumference;
                  const offset = -cumulativeDash;
                  cumulativeDash += dash;
                  const isDimmed =
                    hoveredSegment !== null && hoveredSegment !== seg.status;
                  return (
                    <circle
                      key={seg.status}
                      cx="60"
                      cy="60"
                      fill="transparent"
                      r="48"
                      stroke={seg.color}
                      strokeDasharray={`${dash} ${circumference}`}
                      strokeDashoffset={offset}
                      strokeWidth={hoveredSegment === seg.status ? 18 : 16}
                      opacity={isDimmed ? 0.35 : 1}
                      className="cursor-pointer transition-all duration-150"
                      onMouseEnter={() => setHoveredSegment(seg.status)}
                      onMouseLeave={() => setHoveredSegment(null)}
                      onClick={() => {
                        onFilterCrmByStatus(seg.status);
                        onNavigate('leads-crm');
                      }}
                    />
                  );
                })}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none transition-all duration-150">
                {(() => {
                  const activeSeg = segments.find((s) => s.status === hoveredSegment);
                  if (activeSeg) {
                    return (
                      <>
                        <span
                          className="font-display text-[24px] font-bold leading-none tabular-nums"
                          style={{ color: activeSeg.color }}
                        >
                          {activeSeg.count}
                        </span>
                        <span className="text-[11px] font-semibold text-on-surface uppercase tracking-wider mt-1">
                          {activeSeg.label}
                        </span>
                        <span className="font-mono text-[10px] font-semibold text-outline tabular-nums">
                          {activeSeg.pct}%
                        </span>
                      </>
                    );
                  }
                  return (
                    <>
                      <span className="font-display text-[22px] text-on-surface font-bold leading-none tabular-nums">
                        {totalLeadsCount}
                      </span>
                      <span className="text-[11px] font-semibold text-outline uppercase tracking-wider mt-1">
                        CRM Leads
                      </span>
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="space-y-1.5 text-[13px] pt-1">
              {segments.map((seg) => (
                <button
                  key={seg.status}
                  type="button"
                  onMouseEnter={() => setHoveredSegment(seg.status)}
                  onMouseLeave={() => setHoveredSegment(null)}
                  onClick={() => {
                    onFilterCrmByStatus(seg.status);
                    onNavigate('leads-crm');
                  }}
                  className="w-full flex items-center justify-between p-2 rounded-lg bg-surface-container-low/70 hover:bg-surface-container-low transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${seg.dotClass}`} />
                    <span className="text-on-surface font-medium">{seg.label}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="font-semibold text-on-surface">{seg.count}</span>
                    <span className="text-outline text-[12px]">({seg.pct}%)</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 pt-2 text-center">
            <button
              type="button"
              onClick={() => onNavigate('deal-analytics')}
              className="text-primary hover:underline font-medium text-[13px] inline-flex items-center gap-1"
            >
              <span>Inspect analytics summary</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Recent Inbound Leads Table */}
      <div className="p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs flex flex-col">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-on-surface">
              Recent Leads
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Latest buyer inquiries saved in your Cloud Firestore CRM
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              onFilterCrmByStatus('All');
              onNavigate('leads-crm');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 bg-surface-container-low text-primary hover:bg-primary hover:text-on-primary rounded-lg text-[13px] font-medium transition-colors self-start sm:self-auto whitespace-nowrap shrink-0"
          >
            <span>View All in CRM</span>
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        {recentLeads.length === 0 ? (
          <p className="text-[13px] text-on-surface-variant py-6">
            No leads saved yet. Open Leads CRM to add your first buyer inquiry.
          </p>
        ) : (
        <div className="overflow-x-auto w-full">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-surface-container-low text-outline text-[11px] font-semibold uppercase tracking-wider h-11">
                <th className="py-2 px-4 rounded-l-lg">Lead Details</th>
                <th className="py-2 px-4">Contact</th>
                <th className="py-2 px-4">Target Asset / Zone</th>
                <th className="py-2 px-4">Budget (PKR)</th>
                <th className="py-2 px-4">Match Score</th>
                <th className="py-2 px-4">Status</th>
                <th className="py-2 px-4 rounded-r-lg text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-[14px] divide-y divide-outline-variant/60">
              {recentLeads.map((lead) => (
                <tr
                  key={lead.id}
                  onClick={() => onSelectLead(lead)}
                  className="h-16 hover:bg-surface-container-low/60 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-full bg-primary/10 text-primary font-display font-bold flex items-center justify-center text-[13px] shrink-0">
                        {lead.initials}
                      </div>
                      <div>
                        <div className="text-[13px] text-on-surface font-semibold">
                          {lead.name}
                        </div>
                        <div className="text-[12px] text-outline">{lead.segment}</div>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <div className="text-[13px] text-on-surface">{lead.email}</div>
                    <div className="font-mono text-[12px] text-outline tabular-nums">
                      {lead.phone}
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <div className="inline-flex items-center gap-1.5 text-[13px] font-medium text-on-surface">
                      {lead.targetAsset.toLowerCase().includes('penthouse') ? (
                        <Building2 className="w-3.5 h-3.5 text-primary shrink-0" />
                      ) : lead.targetAsset.toLowerCase().includes('bahria') ? (
                        <Home className="w-3.5 h-3.5 text-primary shrink-0" />
                      ) : (
                        <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                      )}
                      <span>{lead.targetAsset}</span>
                    </div>
                    <div className="text-[12px] text-outline">{lead.targetSpecs}</div>
                  </td>

                  <td className="py-3 px-4 tabular-nums">
                    <span className="font-mono text-[13px] font-bold text-on-surface">
                      {lead.budgetLabel}
                    </span>
                    <span className="block text-[12px] text-secondary font-medium">
                      {lead.financingNote}
                    </span>
                  </td>

                  <td className="py-3 px-4 tabular-nums">
                    <span
                      className={`font-mono font-bold text-[13px] ${
                        lead.aiMatch >= 90 ? 'text-secondary' : 'text-primary'
                      }`}
                    >
                      {lead.aiMatch}%
                    </span>
                  </td>

                  <td className="py-3 px-4">
                    <LeadStatusLabel status={lead.status} />
                  </td>

                  <td
                    className="py-3 px-4 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onSelectLead(lead)}
                        className="p-2 rounded-lg text-outline hover:text-primary hover:bg-surface-container-low transition-colors"
                        title="View Lead Profile"
                        aria-label={`View profile for ${lead.name}`}
                      >
                        <User className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAction('whatsapp', lead)}
                        className="p-2 rounded-lg text-secondary hover:bg-secondary-container/50 transition-colors"
                        title="Log WhatsApp Note"
                        aria-label={`Log WhatsApp note for ${lead.name}`}
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAction('call', lead)}
                        className="p-2 rounded-lg text-primary hover:bg-primary/10 transition-colors"
                        title="Log Call Note"
                        aria-label={`Log call note for ${lead.name}`}
                      >
                        <Phone className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        )}
      </div>

      {/* Bottom Split: Recently Added Properties & Activity Stream */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-stretch">
        {/* Left: Featured Properties */}
        <div className="p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4">
              <div>
                <h2 className="font-display text-[18px] font-semibold text-on-surface">
                  Recent Properties
                </h2>
                <p className="text-[13px] text-on-surface-variant">
                  Listings stored in your Cloud Firestore portfolio
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('property-portfolio')}
                className="text-[13px] font-medium text-primary hover:underline whitespace-nowrap shrink-0"
              >
                View Catalog
              </button>
            </div>

            <div className="space-y-4">
              {featuredProperties.length === 0 ? (
                <p className="text-[13px] text-on-surface-variant py-6">
                  No properties added yet. Click “Add New Listing” to save your first property.
                </p>
              ) : (
                featuredProperties.map((prop) => (
                <button
                  key={prop.id}
                  type="button"
                  onClick={() => onSelectProperty(prop)}
                  className="w-full text-left flex flex-col sm:flex-row gap-4 p-3 rounded-xl bg-surface-container-low hover:bg-surface-container/60 transition-colors group"
                >
                  <div className="relative w-full sm:w-44 h-32 rounded-lg overflow-hidden shrink-0">
                    <PropertyImage
                      src={prop.imageUrl}
                      alt={prop.title}
                      fallbackLabel={prop.mlsId}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    <span className="absolute bottom-2 left-2 text-[11px] font-semibold text-white tracking-wide">
                      {prop.status}
                    </span>
                  </div>

                  <div className="flex flex-col justify-between flex-1 min-w-0 py-0.5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-outline">
                          {prop.mlsId}
                        </span>
                        <div className="flex items-center gap-1 text-[12px] text-on-surface-variant font-mono tabular-nums">
                          <Eye className="w-3.5 h-3.5 text-primary" />
                          <span>{prop.views.toLocaleString()} views</span>
                        </div>
                      </div>
                      <h3 className="font-display text-[15px] text-on-surface truncate font-semibold mt-1">
                        {prop.title}
                      </h3>
                      <p className="text-[12px] text-on-surface-variant truncate mt-0.5">
                        {prop.specsSummary}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 tabular-nums">
                      <span className="font-display text-[17px] text-primary font-bold">
                        {prop.priceLabel}
                      </span>
                      <span className="text-[12px] font-semibold text-secondary">
                        {prop.escrowNote}
                      </span>
                    </div>
                  </div>
                </button>
              ))
              )}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-outline-variant flex items-center justify-between text-[12px] text-outline tabular-nums">
            <span>
              Catalog Asking Sum:{' '}
              <strong className="text-on-surface">
                PKR {totalAskingCr.toFixed(2)} Cr
              </strong>
            </span>
            <span>Cloud Firestore</span>
          </div>
        </div>

        {/* Right: Recent Activity Stream */}
        <div className="p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4">
              <div>
                <h2 className="font-display text-[18px] font-semibold text-on-surface">
                  Recent Activity Feed
                </h2>
                <p className="text-[13px] text-on-surface-variant">
                  Property, CRM, and Gemini AI events saved in Firestore
                </p>
              </div>
              <span className="text-[12px] font-semibold text-secondary whitespace-nowrap">
                Live Sync
              </span>
            </div>

            <div className="space-y-3.5">
              {activities.length === 0 ? (
                <p className="text-[13px] text-on-surface-variant py-6">
                  No activity recorded yet. Create a listing, add a lead, or run Gemini AI to get started.
                </p>
              ) : (
                activities.slice(0, 3).map((act) => {
                  const Icon =
                    act.category === 'qualification'
                      ? ShieldCheck
                      : act.category === 'viewing'
                      ? MessageSquare
                      : ScanText;
                  const iconStyle =
                    act.category === 'qualification'
                      ? 'bg-secondary/10 text-secondary'
                      : act.category === 'viewing'
                      ? 'bg-primary/10 text-primary'
                      : 'bg-surface-container-high text-primary';

                  return (
                    <div
                      key={act.id}
                      className="flex gap-3 p-3 rounded-xl bg-surface-container-low/80 hover:bg-surface-container-low transition-colors"
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${iconStyle}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] text-on-surface font-semibold truncate">
                            {act.title}
                          </span>
                          <span className="font-mono text-[11px] text-outline shrink-0 tabular-nums">
                            {act.timeAgo}
                          </span>
                        </div>
                        <p className="text-[13px] text-on-surface-variant mt-0.5 leading-relaxed">
                          {act.summary}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-4 mt-4 border-t border-outline-variant flex items-center justify-between">
            <span className="text-[12px] text-on-surface-variant tabular-nums">
              {activities.length} events in Firestore
            </span>
            <button
              type="button"
              onClick={() => onNavigate('ai-broker-assistant')}
              className="text-[13px] text-secondary hover:underline font-semibold inline-flex items-center gap-1 whitespace-nowrap"
            >
              <span>Open AI Assistant</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LeadStatusLabel({ status }: { status: LeadStatus }) {
  if (status === 'Qualified') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Qualified</span>
      </span>
    );
  }
  if (status === 'Contacted') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-primary">
        <MessageSquare className="w-3.5 h-3.5 shrink-0" />
        <span>Contacted</span>
      </span>
    );
  }
  if (status === 'Closed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-secondary">
        <BadgeCheck className="w-3.5 h-3.5 shrink-0" />
        <span>Closed</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-amber-700">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>New</span>
    </span>
  );
}

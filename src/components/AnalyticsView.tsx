import { BarChart3, FileText, MapPin } from 'lucide-react';
import type { Lead, LeadStatus, Property } from '../types';

interface AnalyticsViewProps {
  properties: Property[];
  leads: Lead[];
  aiIntentThreshold: number;
  onOpenExport: () => void;
}

export function AnalyticsView({
  properties,
  leads,
  aiIntentThreshold,
  onOpenExport,
}: AnalyticsViewProps) {
  const totalPortfolioCr = properties.reduce((acc, p) => acc + p.pricePkrCr, 0);
  const avgPropertyCr =
    properties.length > 0 ? totalPortfolioCr / properties.length : 0;
  const activeCount = properties.filter((p) => p.status === 'Active').length;

  const avgLeadBudget =
    leads.length > 0
      ? leads.reduce((acc, l) => acc + l.budgetPkrCr, 0) / leads.length
      : 0;
  const avgAiMatch =
    leads.length > 0
      ? Math.round(leads.reduce((acc, l) => acc + l.aiMatch, 0) / leads.length)
      : 0;

  // Dynamic Karachi Location Summary computed strictly from current demo records
  const zoneNames = Array.from(
    new Set([...properties.map((p) => p.zone), ...leads.map((l) => l.zone)])
  );
  const zoneStats = zoneNames.map((zone) => {
    const zoneProps = properties.filter((p) => p.zone === zone);
    const zoneLeads = leads.filter((l) => l.zone === zone);
    const zoneValueCr = zoneProps.reduce((sum, p) => sum + p.pricePkrCr, 0);
    const zoneAvgCr = zoneProps.length > 0 ? zoneValueCr / zoneProps.length : 0;
    const zoneActive = zoneProps.filter((p) => p.status === 'Active').length;
    return {
      zone,
      listingsCount: zoneProps.length,
      activeCount: zoneActive,
      totalAskingCr: zoneValueCr,
      avgAskingCr: zoneAvgCr,
      leadsCount: zoneLeads.length,
    };
  });

  // Dynamic Lead Source Distribution computed from current demo leads
  const sourceCounts = Array.from(
    leads.reduce((map, lead) => {
      map.set(lead.source, (map.get(lead.source) ?? 0) + 1);
      return map;
    }, new Map<string, number>())
  ).map(([source, count]) => ({
    source,
    count,
    pct: leads.length > 0 ? Math.round((count / leads.length) * 100) : 0,
  }));

  // Dynamic Pipeline Stage Summary computed from current demo leads
  const stageOrder: LeadStatus[] = ['New', 'Contacted', 'Qualified', 'Closed'];
  const stageStats = stageOrder.map((stage) => {
    const count = leads.filter((l) => l.status === stage).length;
    return {
      stage,
      count,
      pct: leads.length > 0 ? Math.round((count / leads.length) * 100) : 0,
    };
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] font-semibold text-on-surface tracking-tight">
            Portfolio &amp; Pipeline Analytics
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Metrics calculated directly from your live Cloud Firestore properties and buyer leads
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenExport}
          className="inline-flex items-center gap-2 px-4 py-2 bg-surface-container-lowest border border-outline-variant hover:bg-surface-container-low text-on-surface rounded-lg text-[13px] font-semibold shadow-xs self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <FileText className="w-4 h-4" />
          <span>Export Report</span>
        </button>
      </div>

      {/* Summary Metrics calculated from live Firestore records */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-5 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs">
          <div className="text-[11px] font-semibold text-outline uppercase tracking-wider">
            Inventory Asking Sum
          </div>
          <div className="font-display text-[28px] font-bold text-on-surface tabular-nums mt-1 whitespace-nowrap">
            PKR {totalPortfolioCr.toFixed(2)} Cr
          </div>
          <div className="text-[12px] text-on-surface-variant mt-1 tabular-nums">
            Avg PKR {avgPropertyCr.toFixed(2)} Cr · {activeCount} of {properties.length} active
          </div>
        </div>

        <div className="p-5 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs">
          <div className="text-[11px] font-semibold text-outline uppercase tracking-wider">
            Average Stated Budget
          </div>
          <div className="font-display text-[28px] font-bold text-primary tabular-nums mt-1 whitespace-nowrap">
            PKR {avgLeadBudget.toFixed(2)} Cr
          </div>
          <div className="text-[12px] text-on-surface-variant mt-1 tabular-nums">
            Calculated from {leads.length} CRM buyer records
          </div>
        </div>

        <div className="p-5 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs">
          <div className="text-[11px] font-semibold text-outline uppercase tracking-wider">
            Mean AI Match Score
          </div>
          <div className="font-display text-[28px] font-bold text-secondary tabular-nums mt-1">
            {avgAiMatch}%
          </div>
          <div className="text-[12px] text-on-surface-variant mt-1 tabular-nums">
            Qualification threshold set to {aiIntentThreshold}+ in Settings
          </div>
        </div>
      </div>

      {/* Karachi Location Inventory Breakdown */}
      <div className="p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-on-surface">
              Karachi Location Breakdown
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Aggregated from your Cloud Firestore listings and leads
            </p>
          </div>
          <BarChart3 className="w-5 h-5 text-outline" />
        </div>

        {zoneStats.length === 0 ? (
          <p className="text-[13px] text-on-surface-variant py-6">
            No properties or leads saved yet. Add listings or buyer leads to see location analytics.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead>
                <tr className="bg-surface-container-low text-outline text-[11px] font-semibold uppercase tracking-wider h-11">
                  <th className="py-2 px-4">Karachi Location</th>
                  <th className="py-2 px-4">Listings</th>
                  <th className="py-2 px-4">Active Count</th>
                  <th className="py-2 px-4">Combined Asking</th>
                  <th className="py-2 px-4">Avg Asking Price</th>
                  <th className="py-2 px-4 text-right">Leads in Zone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 text-[13px] tabular-nums">
                {zoneStats.map((row) => (
                  <tr
                    key={row.zone}
                    className="h-14 hover:bg-surface-container-low/60 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-semibold text-on-surface whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                        {row.zone}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 font-mono text-on-surface-variant">
                      {row.listingsCount}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-secondary font-semibold">
                      {row.activeCount}
                    </td>
                    <td className="py-2.5 px-4 font-mono font-bold text-primary whitespace-nowrap">
                      PKR {row.totalAskingCr.toFixed(2)} Cr
                    </td>
                    <td className="py-2.5 px-4 font-mono text-on-surface-variant whitespace-nowrap">
                      PKR {row.avgAskingCr.toFixed(2)} Cr
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-semibold text-on-surface">
                      {row.leadsCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bottom 2-Column Split: Lead Sources & Pipeline Stages */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lead Source Distribution */}
        <div className="p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs space-y-4">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-on-surface">
              Lead Sources
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Distribution across {leads.length} saved CRM lead records
            </p>
          </div>
          {sourceCounts.length === 0 ? (
            <p className="text-[13px] text-on-surface-variant py-4">
              No lead sources recorded yet.
            </p>
          ) : (
            <div className="space-y-4">
              {sourceCounts.map((item) => (
                <div
                  key={item.source}
                  className="p-2 -mx-2 rounded-lg hover:bg-surface-container-low/60 transition-colors space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[13px] tabular-nums">
                    <span className="font-semibold text-on-surface">{item.source}</span>
                    <span className="font-mono text-on-surface-variant whitespace-nowrap">
                      {item.count} leads ({item.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Pipeline Stage Distribution */}
        <div className="p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs space-y-4">
          <div>
            <h2 className="font-display text-[18px] font-semibold text-on-surface">
              Pipeline Stages
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Current stage breakdown from Cloud Firestore
            </p>
          </div>
          <div className="space-y-4">
            {stageStats.map((item) => (
              <div
                key={item.stage}
                className="p-2 -mx-2 rounded-lg hover:bg-surface-container-low/60 transition-colors space-y-1.5"
              >
                <div className="flex items-center justify-between text-[13px] tabular-nums">
                  <span className="font-semibold text-on-surface">{item.stage}</span>
                  <span className="font-mono text-on-surface-variant whitespace-nowrap">
                    {item.count} leads ({item.pct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
                  <div
                    className="h-full rounded-full bg-secondary transition-all duration-300"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

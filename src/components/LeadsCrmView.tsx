import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Database,
  Kanban,
  List,
  Loader2,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Plus,
  Search,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import type { Lead, LeadStatus } from '../types';
import { LeadStatusLabel } from './OverviewView';

interface LeadsCrmViewProps {
  leads: Lead[];
  loading?: boolean;
  error?: string | null;
  seedingDemo?: boolean;
  onSeedDemoLeads?: () => void;
  initialStatusFilter: LeadStatus | 'All';
  onStatusFilterChange: (status: LeadStatus | 'All') => void;
  onOpenAddLead: () => void;
  onEditLead: (lead: Lead) => void;
  onRequestDeleteLead: (lead: Lead) => void;
  onSelectLead: (lead: Lead) => void;
  onStatusChange: (leadId: string, status: LeadStatus) => void;
  onQuickAction: (type: 'whatsapp' | 'call', lead: Lead) => void;
  onAskAiAboutLead: (lead: Lead) => void;
}

const STAGES: ('All' | LeadStatus)[] = [
  'All',
  'Qualified',
  'Contacted',
  'New',
  'Closed',
];

const BOARD_COLUMNS: LeadStatus[] = ['New', 'Contacted', 'Qualified', 'Closed'];

export function LeadsCrmView({
  leads,
  loading = false,
  error = null,
  seedingDemo = false,
  onSeedDemoLeads,
  initialStatusFilter,
  onStatusFilterChange,
  onOpenAddLead,
  onEditLead,
  onRequestDeleteLead,
  onSelectLead,
  onStatusChange,
  onQuickAction,
  onAskAiAboutLead,
}: LeadsCrmViewProps) {
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leads.filter((l) => {
      if (initialStatusFilter !== 'All' && l.status !== initialStatusFilter) {
        return false;
      }
      if (
        q &&
        !l.name.toLowerCase().includes(q) &&
        !l.targetAsset.toLowerCase().includes(q) &&
        !l.zone.toLowerCase().includes(q) &&
        !l.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [leads, initialStatusFilter, query]);

  const pipelineBudgetCr = filtered.reduce((acc, l) => acc + l.budgetPkrCr, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] font-semibold text-on-surface tracking-tight">
            Leads CRM &amp; Pipeline
          </h1>
          <p className="text-[14px] text-on-surface-variant tabular-nums">
            {filtered.length} buyer records · Stated budget sum PKR{' '}
            {pipelineBudgetCr.toFixed(1)} Cr
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddLead}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-tertiary text-on-primary rounded-lg text-[13px] font-semibold shadow-sm self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add Lead</span>
        </button>
      </div>

      {/* Filter & View Mode Toolbar */}
      <div className="p-4 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search demo buyer, property, or zone..."
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-surface-container-low rounded-lg overflow-x-auto">
            {STAGES.map((stage) => (
              <button
                key={stage}
                type="button"
                onClick={() => onStatusFilterChange(stage)}
                className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  initialStatusFilter === stage
                    ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {stage}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-surface-container-low rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-semibold ${
                viewMode === 'table'
                  ? 'bg-surface-container-lowest text-primary shadow-xs'
                  : 'text-outline'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[12px] font-semibold ${
                viewMode === 'board'
                  ? 'bg-surface-container-lowest text-primary shadow-xs'
                  : 'text-outline'
              }`}
            >
              <Kanban className="w-3.5 h-3.5" />
              <span>Pipeline</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-error/10 border border-error/25 text-error text-[13px] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Unable to sync leads</div>
            <div className="mt-0.5 text-[12px]">{error}</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-16 bg-surface-container-lowest border border-outline-variant rounded-xl flex flex-col items-center justify-center gap-3 text-on-surface-variant">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          <span className="text-[13px] font-medium">
            Loading leads from Firestore...
          </span>
        </div>
      ) : viewMode === 'table' ? (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs overflow-x-auto">
          {filtered.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <div className="font-display text-base font-semibold text-on-surface">
                {leads.length === 0
                  ? 'No buyer leads in your CRM yet'
                  : 'No leads found in this stage'}
              </div>
              <p className="text-[13px] text-on-surface-variant max-w-md mx-auto">
                {leads.length === 0
                  ? 'Add your first buyer lead to persist it in Cloud Firestore, or optionally load the sample buyer records.'
                  : 'Clear your search or stage filter to view other leads.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                {leads.length === 0 ? (
                  <>
                    <button
                      type="button"
                      onClick={onOpenAddLead}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-tertiary text-[13px] font-semibold text-on-primary"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add First Lead</span>
                    </button>
                    {onSeedDemoLeads && (
                      <button
                        type="button"
                        disabled={seedingDemo}
                        onClick={onSeedDemoLeads}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container border border-outline-variant text-[13px] font-semibold text-on-surface disabled:opacity-60"
                      >
                        {seedingDemo ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Database className="w-4 h-4 text-secondary" />
                        )}
                        <span>
                          {seedingDemo ? 'Loading Sample Leads...' : 'Load Sample Leads'}
                        </span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('');
                      onStatusFilterChange('All');
                    }}
                    className="px-4 py-2 rounded-lg bg-surface-container-low text-[13px] font-semibold text-primary"
                  >
                    Show All Leads
                  </button>
                )}
              </div>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[840px]">
              <thead>
                <tr className="bg-surface-container-low text-outline text-[11px] font-semibold uppercase tracking-wider h-11">
                  <th className="py-2 px-4">Buyer (Demo)</th>
                  <th className="py-2 px-4">Demo Contact &amp; Source</th>
                  <th className="py-2 px-4">Target Property</th>
                  <th className="py-2 px-4">Stated Budget (PKR)</th>
                  <th className="py-2 px-4">AI Match (Demo)</th>
                  <th className="py-2 px-4">Stage</th>
                  <th className="py-2 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 text-[13px]">
                {filtered.map((lead) => (
                  <tr
                    key={lead.id}
                    onClick={() => onSelectLead(lead)}
                    className="h-16 hover:bg-surface-container-low/60 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-primary/10 text-primary font-display font-bold flex items-center justify-center shrink-0">
                          {lead.initials}
                        </div>
                        <div>
                          <div className="font-semibold text-on-surface">
                            {lead.name}
                          </div>
                          <div className="text-[12px] text-outline">
                            {lead.segment} · {lead.lastActivity}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="text-on-surface">{lead.email}</div>
                      <div className="font-mono text-[12px] text-outline tabular-nums">
                        {lead.phone} · {lead.source}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="inline-flex items-center gap-1 font-medium text-on-surface">
                        <MapPin className="w-3.5 h-3.5 text-primary" />
                        <span>{lead.targetAsset}</span>
                      </div>
                      <div className="text-[12px] text-outline">
                        {lead.targetSpecs}
                      </div>
                    </td>

                    <td className="py-3 px-4 tabular-nums">
                      <div className="font-mono font-bold text-on-surface">
                        {lead.budgetLabel}
                      </div>
                      <div className="text-[12px] text-secondary font-medium">
                        {lead.financingNote}
                      </div>
                    </td>

                    <td className="py-3 px-4 font-mono font-bold text-secondary tabular-nums">
                      {lead.aiMatch}% (Demo)
                    </td>

                    <td className="py-3 px-4" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={lead.status}
                        onChange={(e) =>
                          onStatusChange(lead.id, e.target.value as LeadStatus)
                        }
                        aria-label={`Change stage for ${lead.name}`}
                        className="h-8 px-2.5 rounded-lg bg-surface-container-low border border-outline-variant text-[12px] font-semibold text-on-surface"
                      >
                        {BOARD_COLUMNS.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td
                      className="py-3 px-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onAskAiAboutLead(lead)}
                          title="Preview AI Qualification (Demo)"
                          className="p-2 rounded-lg text-secondary hover:bg-secondary/10"
                        >
                          <Sparkles className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditLead(lead)}
                          title="Edit Lead"
                          className="p-2 rounded-lg text-outline hover:text-primary hover:bg-surface-container-low"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteLead(lead)}
                          title="Delete Lead"
                          className="p-2 rounded-lg text-outline hover:text-error hover:bg-error/10"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectLead(lead)}
                          title="Open Lead Profile"
                          className="p-2 rounded-lg text-outline hover:text-primary hover:bg-surface-container-low"
                        >
                          <User className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickAction('whatsapp', lead)}
                          title="Log WhatsApp Note"
                          className="p-2 rounded-lg text-secondary hover:bg-secondary-container/50"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickAction('call', lead)}
                          title="Log Call Note"
                          className="p-2 rounded-lg text-primary hover:bg-primary/10"
                        >
                          <Phone className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {BOARD_COLUMNS.map((col) => {
            const colLeads = filtered.filter((l) => l.status === col);
            return (
              <div
                key={col}
                className="p-4 bg-surface-container-low/80 border border-outline-variant rounded-xl flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <LeadStatusLabel status={col} />
                  <span className="font-mono text-[12px] font-semibold text-outline tabular-nums">
                    {colLeads.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {colLeads.length === 0 ? (
                    <div className="p-4 rounded-lg border border-dashed border-outline-variant text-center text-[12px] text-outline">
                      No leads in {col}
                    </div>
                  ) : (
                    colLeads.map((lead) => (
                      <div
                        key={lead.id}
                        onClick={() => onSelectLead(lead)}
                        className="p-3.5 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs hover:shadow-sm transition-shadow cursor-pointer space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[13px] text-on-surface truncate">
                            {lead.name}
                          </span>
                          <span className="font-mono text-[12px] font-bold text-secondary tabular-nums">
                            {lead.aiMatch}% Demo
                          </span>
                        </div>
                        <div className="text-[12px] text-on-surface-variant">
                          {lead.targetAsset}
                        </div>
                        <div className="flex items-center justify-between pt-1 text-[12px] tabular-nums">
                          <span className="font-mono font-semibold text-primary">
                            {lead.budgetLabel}
                          </span>
                          <span className="text-outline truncate max-w-[130px]">
                            {lead.zone}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

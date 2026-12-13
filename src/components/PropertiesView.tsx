import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Database,
  Eye,
  LayoutGrid,
  List,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Property, PropertyStatus } from '../types';
import { PropertyImage } from './PropertyImage';

interface PropertiesViewProps {
  properties: Property[];
  loading?: boolean;
  error?: string | null;
  seedingDemo?: boolean;
  onSeedDemoProperties?: () => void;
  onOpenAddListing: () => void;
  onEditProperty: (property: Property) => void;
  onRequestDeleteProperty: (property: Property) => void;
  onSelectProperty: (property: Property) => void;
}

const ZONES = [
  'All Locations',
  'DHA Phase 8',
  'DHA Phase 6',
  'Clifton Block 2',
  'Clifton Block 4',
  'Bahria Town',
];

const STATUSES: ('All' | PropertyStatus)[] = [
  'All',
  'Active',
  'Pending Offer',
  'Under Offer',
  'Sold',
];

export function PropertiesView({
  properties,
  loading = false,
  error = null,
  seedingDemo = false,
  onSeedDemoProperties,
  onOpenAddListing,
  onEditProperty,
  onRequestDeleteProperty,
  onSelectProperty,
}: PropertiesViewProps) {
  const [query, setQuery] = useState('');
  const [zone, setZone] = useState('All Locations');
  const [statusFilter, setStatusFilter] = useState<'All' | PropertyStatus>('All');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'table'>('grid');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return properties.filter((p) => {
      if (zone !== 'All Locations' && p.zone !== zone) return false;
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.mlsId.toLowerCase().includes(q) &&
        !p.zone.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [properties, query, zone, statusFilter]);

  const totalValueCr = filtered.reduce((acc, p) => acc + p.pricePkrCr, 0);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-[26px] font-semibold text-on-surface tracking-tight">
            Property Portfolio
          </h1>
          <p className="text-[14px] text-on-surface-variant tabular-nums">
            Showing {filtered.length} Karachi listings · Combined asking sum PKR{' '}
            {totalValueCr.toFixed(2)} Cr
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenAddListing}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-tertiary text-on-primary rounded-lg text-[13px] font-semibold shadow-sm self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Listing</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="p-4 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-outline absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter ID, title, or Karachi zone..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
          </div>

          <select
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            aria-label="Filter by Karachi location"
            className="h-9 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
          >
            {ZONES.map((z) => (
              <option key={z} value={z}>
                {z}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-surface-container-low rounded-lg overflow-x-auto">
            {STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1 rounded-md text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === st
                    ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-surface-container-low rounded-lg">
            <button
              type="button"
              onClick={() => setLayoutMode('grid')}
              className={`p-1.5 rounded-md ${
                layoutMode === 'grid'
                  ? 'bg-surface-container-lowest text-primary shadow-xs'
                  : 'text-outline'
              }`}
              aria-label="Grid view"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setLayoutMode('table')}
              className={`p-1.5 rounded-md ${
                layoutMode === 'table'
                  ? 'bg-surface-container-lowest text-primary shadow-xs'
                  : 'text-outline'
              }`}
              aria-label="Table view"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Error / Loading / Empty States */}
      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-error/10 border border-error/25 text-error text-[13px] flex items-start gap-2.5"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Unable to sync properties</div>
            <div className="mt-0.5 text-[12px]">{error}</div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="p-16 bg-surface-container-lowest border border-outline-variant rounded-xl flex flex-col items-center justify-center gap-3 text-on-surface-variant">
          <Loader2 className="w-6 h-6 animate-spin text-primary" />
          <span className="text-[13px] font-medium">
            Loading properties from Firestore...
          </span>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 bg-surface-container-lowest border border-outline-variant rounded-xl text-center space-y-3">
          <Building2 className="w-10 h-10 text-outline mx-auto" />
          <div className="font-display text-base font-semibold text-on-surface">
            {properties.length === 0
              ? 'No properties in your database yet'
              : 'No properties match your active filters'}
          </div>
          <p className="text-[13px] text-on-surface-variant max-w-md mx-auto">
            {properties.length === 0
              ? 'Add your first Karachi listing to persist it in Cloud Firestore, or optionally load the sample portfolio dataset.'
              : 'Clear your location or status filter, or add a new property listing.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {properties.length === 0 ? (
              <>
                <button
                  type="button"
                  onClick={onOpenAddListing}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-tertiary text-[13px] font-semibold text-on-primary"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add First Listing</span>
                </button>
                {onSeedDemoProperties && (
                  <button
                    type="button"
                    disabled={seedingDemo}
                    onClick={onSeedDemoProperties}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container border border-outline-variant text-[13px] font-semibold text-on-surface disabled:opacity-60"
                  >
                    {seedingDemo ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Database className="w-4 h-4 text-secondary" />
                    )}
                    <span>
                      {seedingDemo ? 'Loading Sample Data...' : 'Load Sample Karachi Data'}
                    </span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setZone('All Locations');
                  setStatusFilter('All');
                }}
                className="px-4 py-2 rounded-lg bg-surface-container-low text-[13px] font-semibold text-primary"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      ) : layoutMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((prop) => (
            <div
              key={prop.id}
              onClick={() => onSelectProperty(prop)}
              className="text-left bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs overflow-hidden hover:shadow-md transition-all group flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="relative h-48 w-full overflow-hidden">
                  <PropertyImage
                    src={prop.imageUrl}
                    alt={prop.title}
                    fallbackLabel={`${prop.mlsId} · ${prop.zone}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white text-[12px]">
                    <span className="font-mono font-semibold">{prop.mlsId}</span>
                    <span className="font-semibold">{prop.status}</span>
                  </div>
                </div>

                <div className="p-5 space-y-2">
                  <div className="flex items-center justify-between text-[12px] text-outline">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-primary" />
                      {prop.zone}
                    </span>
                    <span className="font-mono tabular-nums inline-flex items-center gap-1">
                      <Eye className="w-3.5 h-3.5" />
                      {prop.views.toLocaleString()}
                    </span>
                  </div>
                  <h3 className="font-display text-[16px] font-semibold text-on-surface line-clamp-1">
                    {prop.title}
                  </h3>
                  <p className="text-[13px] text-on-surface-variant line-clamp-2">
                    {prop.specsSummary}
                  </p>
                </div>
              </div>

              <div
                className="px-5 py-3.5 border-t border-outline-variant flex items-center justify-between tabular-nums"
                onClick={(e) => e.stopPropagation()}
              >
                <div>
                  <span className="font-display text-[18px] font-bold text-primary">
                    {prop.priceLabel}
                  </span>
                  <span className="block text-[11px] font-medium text-secondary">
                    {prop.status} · Demo
                  </span>
                </div>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onEditProperty(prop)}
                    title="Edit Listing"
                    aria-label={`Edit ${prop.title}`}
                    className="p-2 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onRequestDeleteProperty(prop)}
                    title="Delete Listing"
                    aria-label={`Delete ${prop.title}`}
                    className="p-2 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-surface-container-low text-outline text-[11px] font-semibold uppercase tracking-wider h-11">
                <th className="py-2 px-4">Demo ID</th>
                <th className="py-2 px-4">Listing Title</th>
                <th className="py-2 px-4">Karachi Zone</th>
                <th className="py-2 px-4">Size</th>
                <th className="py-2 px-4">Asking Price</th>
                <th className="py-2 px-4">Status</th>
                <th className="py-2 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/60 text-[13px]">
              {filtered.map((prop) => (
                <tr
                  key={prop.id}
                  onClick={() => onSelectProperty(prop)}
                  className="h-14 hover:bg-surface-container-low/60 cursor-pointer"
                >
                  <td className="py-2.5 px-4 font-mono text-[12px] text-outline">
                    {prop.mlsId}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-on-surface">
                    {prop.title}
                  </td>
                  <td className="py-2.5 px-4 text-on-surface-variant">{prop.zone}</td>
                  <td className="py-2.5 px-4 text-on-surface-variant">
                    {prop.areaLabel}
                  </td>
                  <td className="py-2.5 px-4 font-mono font-bold text-primary tabular-nums">
                    {prop.priceLabel}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-secondary">
                    {prop.status}
                  </td>
                  <td
                    className="py-2.5 px-4 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onEditProperty(prop)}
                        title="Edit Listing"
                        className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-low"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteProperty(prop)}
                        title="Delete Listing"
                        className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10"
                      >
                        <Trash2 className="w-4 h-4" />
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
  );
}

import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Pencil,
  Phone,
  Printer,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { Lead, LeadStatus, Property, PropertyStatus } from '../types';
import { PROPERTY_IMAGE_PRESETS } from '../data/mockData';
import { getFollowUpState } from '../utils/followUp';
import { PropertyImage } from './PropertyImage';

/* -------------------------------------------------------------------------- */
/* Add / Edit Property Modal (with live image preview)                         */
/* -------------------------------------------------------------------------- */
interface PropertyFormModalProps {
  open: boolean;
  editingProperty: Property | null;
  onClose: () => void;
  onSave: (
    payload: Omit<Property, 'id' | 'views' | 'addedAt'>,
    existingId?: string,
    imageFile?: File | null
  ) => Promise<void>;
}

export function PropertyFormModal({
  open,
  editingProperty,
  onClose,
  onSave,
}: PropertyFormModalProps) {
  const [title, setTitle] = useState('');
  const [mlsId, setMlsId] = useState('DEMO-KAR-0107');
  const [zone, setZone] = useState('DHA Phase 8');
  const [type, setType] = useState<Property['type']>('Villa');
  const [beds, setBeds] = useState('5');
  const [baths, setBaths] = useState('6');
  const [areaLabel, setAreaLabel] = useState('1,000 Sq Yards');
  const [pricePkrCr, setPricePkrCr] = useState('18.50');
  const [status, setStatus] = useState<PropertyStatus>('Active');
  const [imageUrl, setImageUrl] = useState<string>(PROPERTY_IMAGE_PRESETS[0].url);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (!open) return;
    setPendingFile(null);
    setFormError(null);
    setSaving(false);
    setPreviewObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (editingProperty) {
      setTitle(editingProperty.title);
      setMlsId(editingProperty.mlsId);
      setZone(editingProperty.zone);
      setType(editingProperty.type);
      setBeds(String(editingProperty.beds));
      setBaths(String(editingProperty.baths));
      setAreaLabel(editingProperty.areaLabel);
      setPricePkrCr(editingProperty.pricePkrCr.toFixed(2));
      setStatus(editingProperty.status);
      setImageUrl(editingProperty.imageUrl ?? PROPERTY_IMAGE_PRESETS[0].url);
      setDescription(editingProperty.description);
    } else {
      setTitle('');
      setMlsId(`PROP-KAR-${Math.floor(110 + Math.random() * 880)}`);
      setZone('DHA Phase 8');
      setType('Villa');
      setBeds('5');
      setBaths('6');
      setAreaLabel('1,000 Sq Yards');
      setPricePkrCr('18.50');
      setStatus('Active');
      setImageUrl(PROPERTY_IMAGE_PRESETS[0].url);
      setDescription('');
    }
  }, [open, editingProperty]);

  useEffect(() => {
    return () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
      }
    };
  }, [previewObjectUrl]);

  if (!open) return null;

  const handleFilePreview = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFormError('Please select a valid image file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setFormError('Image file must be smaller than 5 MB.');
      return;
    }
    setFormError(null);
    setPendingFile(file);
    setPreviewObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setFormError(null);
    setSaving(true);
    const numericPrice = Math.max(0.25, Number(pricePkrCr) || 10);
    const bCount = Math.max(0, Number(beds) || 0);
    const baCount = Math.max(1, Number(baths) || 2);
    const cleanArea = areaLabel.trim() || '500 Sq Yards';

    try {
      await onSave(
        {
          isDemo: editingProperty?.isDemo ?? false,
          mlsId: mlsId.trim() || `PROP-KAR-${Math.floor(100 + Math.random() * 899)}`,
          title: title.trim(),
          zone,
          type,
          beds: bCount,
          baths: baCount,
          areaLabel: cleanArea,
          specsSummary: `${bCount > 0 ? `${bCount} Bed · ` : ''}${baCount} Bath · ${cleanArea}`,
          pricePkrCr: numericPrice,
          priceLabel: `PKR ${numericPrice.toFixed(2)} Cr`,
          status,
          qualifiedOffers: editingProperty?.qualifiedOffers ?? 0,
          escrowNote:
            status === 'Active'
              ? 'Active Listing'
              : status === 'Sold'
              ? 'Marked Sold'
              : status,
          imageUrl: pendingFile ? undefined : imageUrl.trim() || undefined,
          imageStoragePath: editingProperty?.imageStoragePath,
          featured: editingProperty?.featured ?? true,
          description:
            description.trim() ||
            `${zone} ${type.toLowerCase()} listing tracked in EstateFlow AI.`,
        },
        editingProperty?.id,
        pendingFile
      );
      onClose();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Could not save property. Please check your connection and permissions.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="property-form-title"
    >
      <div className="w-full max-w-2xl bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-outline-variant">
          <div>
            <h2
              id="property-form-title"
              className="font-display text-lg font-semibold text-on-surface"
            >
              {editingProperty ? 'Edit Demo Property Listing' : 'Add Demo Property Listing'}
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              Saved to Cloud Firestore · Images uploaded to Firebase Storage
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-error/10 border border-error/25 text-error text-[12px]"
            >
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {/* Image Preview Box */}
            <div className="md:col-span-2 space-y-2">
              <div className="text-[12px] font-semibold text-on-surface-variant">
                Image Preview
              </div>
              <div className="relative h-36 w-full rounded-xl overflow-hidden border border-outline-variant bg-surface-container-low">
                <PropertyImage
                  src={previewObjectUrl ?? imageUrl}
                  alt={title || 'Property preview'}
                  fallbackLabel={mlsId}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] font-medium text-outline">
                  Preset Photo
                </label>
                <select
                  value={
                    !pendingFile &&
                    PROPERTY_IMAGE_PRESETS.some((p) => p.url === imageUrl)
                      ? imageUrl
                      : ''
                  }
                  onChange={(e) => {
                    if (e.target.value) {
                      setPendingFile(null);
                      setPreviewObjectUrl((prev) => {
                        if (prev) URL.revokeObjectURL(prev);
                        return null;
                      });
                      setImageUrl(e.target.value);
                    }
                  }}
                  className="h-9 px-2.5 rounded-lg bg-surface border border-outline-variant text-[12px] text-on-surface"
                >
                  <option value="">Custom / Uploaded Image</option>
                  {PROPERTY_IMAGE_PRESETS.map((preset) => (
                    <option key={preset.label} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container border border-outline-variant text-[12px] font-medium text-on-surface cursor-pointer">
                  <ImageIcon className="w-3.5 h-3.5 text-primary" />
                  <span>{pendingFile ? pendingFile.name.slice(0, 18) : 'Upload Image (< 5 MB)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFilePreview}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {/* Form Fields */}
            <div className="md:col-span-3 space-y-3">
              <div>
                <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                  Property Headline
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Modern Courtyard Villa · DHA Phase 8"
                  className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                    Demo Reference ID
                  </label>
                  <input
                    value={mlsId}
                    onChange={(e) => setMlsId(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant font-mono text-[13px] text-on-surface"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                    Image URL (Optional)
                  </label>
                  <input
                    value={imageUrl.startsWith('data:') ? '' : imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... or choose preset"
                    className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[12px] text-on-surface"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                    Karachi Location
                  </label>
                  <select
                    value={zone}
                    onChange={(e) => setZone(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
                  >
                    <option>DHA Phase 8</option>
                    <option>DHA Phase 6</option>
                    <option>Clifton Block 2</option>
                    <option>Clifton Block 4</option>
                    <option>Bahria Town</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                    Asset Type
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as Property['type'])}
                    className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
                  >
                    <option value="Villa">Villa</option>
                    <option value="Penthouse">Penthouse</option>
                    <option value="Residence">Residence</option>
                    <option value="Commercial">Commercial</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Beds
              </label>
              <input
                type="number"
                min="0"
                value={beds}
                onChange={(e) => setBeds(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant font-mono text-[13px] text-on-surface"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Baths
              </label>
              <input
                type="number"
                min="1"
                value={baths}
                onChange={(e) => setBaths(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant font-mono text-[13px] text-on-surface"
              />
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Size (Sq Yds/Ft)
              </label>
              <input
                value={areaLabel}
                onChange={(e) => setAreaLabel(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Price (PKR Cr)
              </label>
              <input
                type="number"
                step="0.25"
                min="0.25"
                value={pricePkrCr}
                onChange={(e) => setPricePkrCr(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant font-mono text-[13px] text-on-surface"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PropertyStatus)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
              >
                <option value="Active">Active</option>
                <option value="Pending Offer">Pending Offer</option>
                <option value="Under Offer">Under Offer</option>
                <option value="Sold">Sold</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
              Property Brief (Demo Notes)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Corner plot, solar backup, landscaped courtyard..."
              className="w-full p-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-outline-variant">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg text-[13px] font-medium text-on-surface-variant hover:bg-surface-container-low disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-[13px] font-semibold bg-primary hover:bg-tertiary disabled:opacity-60 text-on-primary shadow-sm transition-colors"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {saving
                  ? pendingFile
                    ? 'Uploading & Saving...'
                    : 'Saving...'
                  : editingProperty
                  ? 'Save Changes'
                  : 'Add Property'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Confirm Delete Property Dialog                                              */
/* -------------------------------------------------------------------------- */
interface ConfirmDeleteModalProps {
  property: Property | null;
  onClose: () => void;
  onConfirm: (propertyId: string) => void;
}

export function ConfirmDeleteModal({
  property,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  if (!property) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-property-title"
    >
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-error/10 text-error flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3
              id="delete-property-title"
              className="font-display text-base font-bold text-on-surface"
            >
              Delete Demo Property?
            </h3>
            <p className="text-[13px] text-on-surface-variant mt-1">
              Remove <strong className="text-on-surface">{property.title}</strong> (
              <span className="font-mono">{property.mlsId}</span>) from local demo inventory?
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-[13px] font-medium text-on-surface-variant hover:bg-surface-container-low"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(property.id);
              onClose();
            }}
            className="px-4 py-2 rounded-lg text-[13px] font-semibold bg-error hover:bg-red-700 text-white"
          >
            Delete Listing
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Add / Edit Lead Modal                                                       */
/* -------------------------------------------------------------------------- */
interface LeadFormModalProps {
  open: boolean;
  editingLead: Lead | null;
  onClose: () => void;
  onSave: (
    lead: Omit<Lead, 'id' | 'initials' | 'lastActivity' | 'notes'>,
    existingId?: string
  ) => Promise<void>;
}

export function LeadFormModal({
  open,
  editingLead,
  onClose,
  onSave,
}: LeadFormModalProps) {
  const [name, setName] = useState('');
  const [segment, setSegment] = useState('Private Buyer');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+92 300 000 0000');
  const [targetAsset, setTargetAsset] = useState('DHA Phase 8 Villa');
  const [zone, setZone] = useState('DHA Phase 8');
  const [budgetPkrCr, setBudgetPkrCr] = useState('15.0');
  const [financingNote, setFinancingNote] = useState('Cash Preference');
  const [source, setSource] = useState('Web Form');
  const [status, setStatus] = useState<LeadStatus>('New');
  const [followUpDate, setFollowUpDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSaving(false);
    setFormError(null);
    if (editingLead) {
      setName(editingLead.name);
      setSegment(editingLead.segment);
      setEmail(editingLead.email);
      setPhone(editingLead.phone);
      setTargetAsset(editingLead.targetAsset);
      setZone(editingLead.zone);
      setBudgetPkrCr(String(editingLead.budgetPkrCr));
      setFinancingNote(editingLead.financingNote);
      setSource(editingLead.source);
      setStatus(editingLead.status);
      setFollowUpDate(editingLead.followUpDate ?? '');
    } else {
      setName('');
      setSegment('Private Buyer');
      setEmail('');
      setPhone('+92 300 000 0000');
      setTargetAsset('DHA Phase 8 Villa');
      setZone('DHA Phase 8');
      setBudgetPkrCr('15.0');
      setFinancingNote('Cash Preference');
      setSource('Web Form');
      setStatus('New');
      setFollowUpDate('');
    }
  }, [open, editingLead]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setFormError(null);
    const budget = Math.max(0.5, Number(budgetPkrCr) || 10);
    try {
      await onSave(
        {
          isDemo: editingLead?.isDemo ?? false,
          name: name.trim(),
          segment: segment.trim() || 'Private Buyer',
          email: email.trim(),
          phone: phone.trim(),
          targetAsset: targetAsset.trim(),
          targetSpecs: `${zone} · ${targetAsset.trim()}`,
          zone,
          budgetPkrCr: budget,
          budgetLabel: `PKR ${budget.toFixed(1)} Cr`,
          financingNote: financingNote.trim() || 'Preference Not Specified',
          aiMatch:
            editingLead?.aiMatch ??
            (status === 'Qualified' ? 90 : status === 'Contacted' ? 82 : 74),
          status,
          source: source.trim() || 'Web Form',
          followUpDate: followUpDate.trim() || undefined,
        },
        editingLead?.id
      );
      onClose();
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Unable to save buyer lead.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-lead-title"
    >
      <div className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-outline-variant">
          <div>
            <h2
              id="add-lead-title"
              className="font-display text-lg font-semibold text-on-surface"
            >
              {editingLead ? 'Edit Buyer Lead' : 'Add Buyer Lead'}
            </h2>
            <p className="text-[12px] text-outline">
              Persisted in Cloud Firestore for your account
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {formError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-error/10 border border-error/25 text-error text-[12px]"
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Buyer Name
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Tariq Ahmed"
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Buyer Segment
              </label>
              <input
                value={segment}
                onChange={(e) => setSegment(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="buyer@example.com"
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Phone
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant font-mono text-[13px] text-on-surface"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Target Zone
              </label>
              <select
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
              >
                <option>DHA Phase 8</option>
                <option>DHA Phase 6</option>
                <option>Clifton Block 2</option>
                <option>Clifton Block 4</option>
                <option>Bahria Town</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Budget (PKR Cr)
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={budgetPkrCr}
                onChange={(e) => setBudgetPkrCr(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant font-mono text-[13px] text-on-surface"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Pipeline Stage
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as LeadStatus)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
              >
                <option value="New">New</option>
                <option value="Contacted">Contacted</option>
                <option value="Qualified">Qualified</option>
                <option value="Closed">Closed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Source
              </label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
              >
                <option>Web Form</option>
                <option>WhatsApp Inquiry</option>
                <option>Referral</option>
                <option>Direct Walk-In</option>
              </select>
            </div>
            <div className="sm:col-span-1">
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Target Property
              </label>
              <input
                value={targetAsset}
                onChange={(e) => setTargetAsset(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
              />
            </div>
            <div className="sm:col-span-1">
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Payment Preference
              </label>
              <input
                value={financingNote}
                onChange={(e) => setFinancingNote(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Follow-Up Reminder Date
              </label>
              <input
                type="date"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant font-mono text-[13px] text-on-surface"
              />
            </div>
            {followUpDate && (
              <button
                type="button"
                onClick={() => setFollowUpDate('')}
                className="h-10 px-3 rounded-lg border border-outline-variant bg-surface-container-low hover:bg-surface-container text-[12px] font-semibold text-on-surface-variant justify-self-start"
              >
                Clear Reminder
              </button>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-outline-variant">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-[13px] font-medium text-on-surface-variant hover:bg-surface-container-low disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-[13px] font-semibold bg-primary hover:bg-tertiary disabled:opacity-60 text-on-primary shadow-sm"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>
                {saving ? 'Saving...' : editingLead ? 'Save Changes' : 'Save Lead'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Confirm Delete Lead Dialog                                                  */
/* -------------------------------------------------------------------------- */
interface ConfirmDeleteLeadModalProps {
  lead: Lead | null;
  onClose: () => void;
  onConfirm: (leadId: string) => void;
}

export function ConfirmDeleteLeadModal({
  lead,
  onClose,
  onConfirm,
}: ConfirmDeleteLeadModalProps) {
  if (!lead) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-lead-title"
    >
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-2xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-error/10 text-error flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3
              id="delete-lead-title"
              className="font-display text-base font-bold text-on-surface"
            >
              Delete Buyer Lead?
            </h3>
            <p className="text-[13px] text-on-surface-variant mt-1">
              Permanently remove <strong className="text-on-surface">{lead.name}</strong> and its activity notes from Cloud Firestore?
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-outline-variant">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-[13px] font-medium text-on-surface-variant hover:bg-surface-container-low"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm(lead.id);
              onClose();
            }}
            className="px-4 py-2 rounded-lg text-[13px] font-semibold bg-error hover:bg-red-700 text-white"
          >
            Delete Lead
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Lead Detail Drawer                                                          */
/* -------------------------------------------------------------------------- */
interface LeadDrawerProps {
  lead: Lead | null;
  onClose: () => void;
  onStatusChange: (leadId: string, status: LeadStatus) => void;
  onFollowUpChange: (leadId: string, followUpDate: string | null) => void;
  onEditLead: (lead: Lead) => void;
  onRequestDeleteLead: (lead: Lead) => void;
  onAddNote: (leadId: string, channel: 'WhatsApp' | 'Phone' | 'Viewing', message: string) => void;
  onAskAiAboutLead: (lead: Lead) => void;
}

export function LeadDrawer({
  lead,
  onClose,
  onStatusChange,
  onFollowUpChange,
  onEditLead,
  onRequestDeleteLead,
  onAddNote,
  onAskAiAboutLead,
}: LeadDrawerProps) {
  const [noteText, setNoteText] = useState('');
  const [channel, setChannel] = useState<'WhatsApp' | 'Phone' | 'Viewing'>('WhatsApp');

  if (!lead) return null;

  const followUpState = getFollowUpState(lead.followUpDate, lead.status);

  const handleLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    onAddNote(lead.id, channel, noteText.trim());
    setNoteText('');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-on-surface/35 backdrop-blur-xs">
      <div className="w-full max-w-md bg-surface-container-lowest h-full shadow-2xl border-l border-outline-variant flex flex-col justify-between overflow-y-auto">
        <div>
          <div className="px-6 py-5 border-b border-outline-variant flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-primary/10 text-primary font-display font-bold flex items-center justify-center text-sm shrink-0">
                {lead.initials}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-lg font-bold text-on-surface">
                    {lead.name}
                  </h2>
                  <span className="font-mono text-[10px] font-semibold text-secondary">
                    DEMO RECORD
                  </span>
                </div>
                <p className="text-[13px] text-on-surface-variant">
                  {lead.segment} · {lead.source}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
              aria-label="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-6 space-y-5">
            {/* Key Metrics Strip */}
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-surface-container-low">
              <div>
                <div className="text-[11px] font-semibold text-outline">
                  Stated Budget (Demo)
                </div>
                <div className="font-mono text-[16px] font-bold text-on-surface tabular-nums mt-0.5">
                  {lead.budgetLabel}
                </div>
                <div className="text-[12px] text-secondary font-medium">
                  {lead.financingNote}
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-outline">
                  AI Match Score (Demo)
                </div>
                <div className="font-mono text-[16px] font-bold text-secondary tabular-nums mt-0.5">
                  {lead.aiMatch}% Fit (Demo)
                </div>
                <div className="text-[12px] text-on-surface-variant truncate">
                  {lead.zone}
                </div>
              </div>
            </div>

            {/* Demo Contact & Target Asset */}
            <div className="p-4 rounded-xl border border-outline-variant space-y-2.5 text-[13px]">
              <div className="text-[11px] font-semibold text-outline uppercase tracking-wider">
                Demo Contact Details (Not Real Customer Data)
              </div>
              <div className="flex items-center gap-2.5 text-on-surface">
                <Mail className="w-4 h-4 text-outline shrink-0" />
                <span>{lead.email}</span>
              </div>
              <div className="flex items-center gap-2.5 text-on-surface font-mono">
                <Phone className="w-4 h-4 text-outline shrink-0" />
                <span>{lead.phone}</span>
              </div>
              <div className="flex items-center gap-2.5 text-on-surface pt-1 border-t border-outline-variant/60">
                <MapPin className="w-4 h-4 text-primary shrink-0" />
                <span>
                  {lead.targetAsset} — {lead.targetSpecs}
                </span>
              </div>
            </div>

            {/* Pipeline Stage Control */}
            <div>
              <label className="block text-[12px] font-semibold text-outline mb-2">
                Pipeline Stage (Cloud Firestore)
              </label>
              <div className="grid grid-cols-4 gap-1.5 p-1 bg-surface-container-low rounded-lg">
                {(['New', 'Contacted', 'Qualified', 'Closed'] as LeadStatus[]).map(
                  (stage) => (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => onStatusChange(lead.id, stage)}
                      className={`py-1.5 px-2 rounded-md text-[12px] font-semibold transition-colors whitespace-nowrap ${
                        lead.status === stage
                          ? 'bg-primary text-on-primary shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {stage}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Follow-Up Reminder Date */}
            <div className="p-3.5 rounded-xl bg-surface-container-low space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="drawer-followup-date"
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-on-surface"
                >
                  <CalendarClock className="w-3.5 h-3.5 text-primary" />
                  <span>Follow-Up Reminder</span>
                </label>
                {followUpState.tone !== 'none' && (
                  <span
                    className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                      followUpState.tone === 'overdue'
                        ? 'bg-error/10 text-error'
                        : followUpState.tone === 'today'
                        ? 'bg-amber-500/15 text-amber-800'
                        : 'bg-secondary/10 text-secondary'
                    }`}
                  >
                    {followUpState.label}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <input
                  id="drawer-followup-date"
                  type="date"
                  value={lead.followUpDate ?? ''}
                  onChange={(e) =>
                    onFollowUpChange(lead.id, e.target.value || null)
                  }
                  className="flex-1 h-9 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant font-mono text-[12px] text-on-surface"
                />
                {lead.followUpDate && (
                  <button
                    type="button"
                    onClick={() => onFollowUpChange(lead.id, null)}
                    className="h-9 px-3 rounded-lg border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-[12px] font-medium text-on-surface-variant shrink-0"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {/* Edit / Delete / AI Qualification Actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onEditLead(lead)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-outline-variant bg-surface-container-low hover:bg-surface-container text-on-surface text-[13px] font-semibold transition-colors"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit Lead</span>
              </button>
              <button
                type="button"
                onClick={() => onRequestDeleteLead(lead)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-error/25 bg-error/5 hover:bg-error/10 text-error text-[13px] font-semibold transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => onAskAiAboutLead(lead)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-secondary/10 hover:bg-secondary/15 text-secondary font-semibold text-[13px] transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Run AI Lead Qualification</span>
            </button>

            {/* Activity Notes */}
            <div>
              <div className="text-[12px] font-semibold text-outline mb-2.5">
                Activity &amp; Follow-Up Log (Cloud Firestore)
              </div>
              <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                {lead.notes.map((note) => (
                  <div
                    key={note.id}
                    className="p-3 rounded-xl bg-surface-container-low text-[12px]"
                  >
                    <div className="flex items-center justify-between text-outline mb-1">
                      <span className="font-semibold text-on-surface">
                        {note.author} · {note.channel}
                      </span>
                      <span className="font-mono tabular-nums">{note.timestamp}</span>
                    </div>
                    <p className="text-on-surface-variant leading-relaxed">
                      {note.message}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleLog}
          className="p-4 border-t border-outline-variant bg-surface-container-low/70 space-y-2"
        >
          <div className="flex items-center gap-2">
            {(['WhatsApp', 'Phone', 'Viewing'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setChannel(c)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                  channel === c
                    ? 'bg-surface-container-lowest text-primary shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder={`Add ${channel} note...`}
              className="flex-1 h-9 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
            <button
              type="submit"
              className="h-9 px-3.5 rounded-lg bg-primary hover:bg-tertiary text-on-primary text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Log</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Property Detail Drawer                                                      */
/* -------------------------------------------------------------------------- */
interface PropertyDrawerProps {
  property: Property | null;
  onClose: () => void;
  onStatusChange: (propertyId: string, status: PropertyStatus) => void;
  onEditProperty: (property: Property) => void;
  onRequestDeleteProperty: (property: Property) => void;
  onDraftCopyWithAi: (property: Property) => void;
}

export function PropertyDrawer({
  property,
  onClose,
  onStatusChange,
  onEditProperty,
  onRequestDeleteProperty,
  onDraftCopyWithAi,
}: PropertyDrawerProps) {
  if (!property) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-on-surface/35 backdrop-blur-xs">
      <div className="w-full max-w-lg bg-surface-container-lowest h-full shadow-2xl border-l border-outline-variant flex flex-col justify-between overflow-y-auto">
        <div>
          <div className="relative h-56 w-full bg-surface-container-low">
            <PropertyImage
              src={property.imageUrl}
              alt={property.title}
              fallbackLabel={property.mlsId}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 p-2 rounded-lg bg-black/55 text-white hover:bg-black/75"
              aria-label="Close property drawer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="absolute bottom-4 left-5 right-5 text-white">
              <div className="font-mono text-[12px] text-white/85">
                {property.mlsId} · {property.zone} · DEMO DATA
              </div>
              <h2 className="font-display text-xl font-bold leading-snug mt-0.5">
                {property.title}
              </h2>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="flex items-baseline justify-between">
              <div>
                <div className="text-[11px] font-semibold text-outline">
                  Demo Asking Price
                </div>
                <div className="font-display text-2xl font-bold text-primary tabular-nums">
                  {property.priceLabel}
                </div>
              </div>
              <div className="text-right font-mono text-[12px] text-on-surface-variant tabular-nums">
                <div>{property.views.toLocaleString()} Sample Views</div>
                <div className="text-secondary font-semibold">
                  {property.status}
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container-low text-[13px] text-on-surface">
              {property.specsSummary}
            </div>

            <div>
              <div className="text-[12px] font-semibold text-outline mb-1.5">
                Property Description (Demo)
              </div>
              <p className="text-[14px] text-on-surface-variant leading-relaxed">
                {property.description}
              </p>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-outline mb-2">
                Listing Status
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-surface-container-low rounded-lg">
                {(['Active', 'Pending Offer', 'Under Offer', 'Sold'] as PropertyStatus[]).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => onStatusChange(property.id, st)}
                      className={`py-1.5 px-2 rounded-md text-[12px] font-semibold transition-colors whitespace-nowrap ${
                        property.status === st
                          ? 'bg-primary text-on-primary shadow-xs'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {st}
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-outline-variant flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onEditProperty(property)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-outline-variant bg-surface-container-low hover:bg-surface-container text-on-surface text-[13px] font-semibold transition-colors"
          >
            <Pencil className="w-4 h-4" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => onRequestDeleteProperty(property)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-error/25 bg-error/5 hover:bg-error/10 text-error text-[13px] font-semibold transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            <span>Delete</span>
          </button>
          <button
            type="button"
            onClick={() => onDraftCopyWithAi(property)}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-tertiary text-on-primary text-[13px] font-semibold shadow-sm transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4" />
            <span>Draft Brochure (Demo AI)</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Quick Action Modal (Local WhatsApp / Call Note Logger)                      */
/* -------------------------------------------------------------------------- */
interface QuickActionModalProps {
  action: { type: 'whatsapp' | 'call'; lead: Lead } | null;
  onClose: () => void;
  onConfirm: (leadId: string, channel: 'WhatsApp' | 'Phone', message: string) => void;
}

export function QuickActionModal({
  action,
  onClose,
  onConfirm,
}: QuickActionModalProps) {
  const [message, setMessage] = useState('');

  if (!action) return null;

  const isWhatsapp = action.type === 'whatsapp';
  const defaultPlaceholder = isWhatsapp
    ? `Demo note: Prepared property details for ${action.lead.targetAsset} (${action.lead.budgetLabel}). WhatsApp integration is not connected.`
    : `Demo call log: Followed up with ${action.lead.name} regarding ${action.lead.targetAsset}.`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(
      action.lead.id,
      isWhatsapp ? 'WhatsApp' : 'Phone',
      message.trim() || defaultPlaceholder
    );
    setMessage('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {isWhatsapp ? (
              <MessageSquare className="w-5 h-5 text-secondary" />
            ) : (
              <Phone className="w-5 h-5 text-primary" />
            )}
            <h3 className="font-display text-base font-bold text-on-surface">
              {isWhatsapp ? 'Log WhatsApp Note (Demo)' : 'Log Phone Call Note (Demo)'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 rounded-xl bg-surface-container-low text-[13px]">
          <div className="font-semibold text-on-surface">{action.lead.name}</div>
          <div className="font-mono text-[12px] text-outline mt-0.5">
            Demo Contact: {action.lead.phone} · {action.lead.targetAsset}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder={defaultPlaceholder}
            className="w-full p-3 rounded-xl bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-[13px] font-medium text-on-surface-variant hover:bg-surface-container-low"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg text-[13px] font-semibold bg-primary hover:bg-tertiary text-on-primary"
            >
              Save Local Note
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Export Demo Report Modal                                                    */
/* -------------------------------------------------------------------------- */
interface ExportReportModalProps {
  open: boolean;
  onClose: () => void;
  properties: Property[];
  leads: Lead[];
}

export function ExportReportModal({
  open,
  onClose,
  properties,
  leads,
}: ExportReportModalProps) {
  if (!open) return null;

  const totalPortfolioCr = properties.reduce((sum, p) => sum + p.pricePkrCr, 0);
  const qualifiedCount = leads.filter((l) => l.status === 'Qualified').length;

  const escapeCsvCell = (value: string): string => {
    const str = String(value ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };

  const handleDownloadCsv = () => {
    const header = ['Ref ID', 'Property', 'Zone', 'Status', 'Price (PKR Cr)', 'Views'];
    const rows = properties.map((p) => [
      escapeCsvCell(p.mlsId),
      escapeCsvCell(p.title),
      escapeCsvCell(p.zone),
      escapeCsvCell(p.status),
      escapeCsvCell(p.pricePkrCr.toFixed(2)),
      escapeCsvCell(String(p.views)),
    ]);
    const csv = [header.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'estateflow-ai-portfolio.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold text-on-surface">
              Demo Portfolio Summary Export
            </h3>
            <p className="text-[13px] text-on-surface-variant">
              Calculated from current local Karachi demo records
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 rounded-xl bg-surface-container-low">
            <div className="text-[11px] font-semibold text-outline">
              Asking Total
            </div>
            <div className="font-mono text-lg font-bold text-primary tabular-nums mt-0.5">
              PKR {totalPortfolioCr.toFixed(1)} Cr
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-surface-container-low">
            <div className="text-[11px] font-semibold text-outline">
              Demo Listings
            </div>
            <div className="font-mono text-lg font-bold text-on-surface tabular-nums mt-0.5">
              {properties.length} Items
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-surface-container-low">
            <div className="text-[11px] font-semibold text-outline">
              Qualified (Demo)
            </div>
            <div className="font-mono text-lg font-bold text-secondary tabular-nums mt-0.5">
              {qualifiedCount} Leads
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-outline-variant">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-[13px] font-semibold"
          >
            <Download className="w-4 h-4" />
            <span>Download CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              setTimeout(() => window.print(), 120);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-tertiary text-on-primary text-[13px] font-semibold"
          >
            <Printer className="w-4 h-4" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Help Modal                                                                  */
/* -------------------------------------------------------------------------- */
export function HelpModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/40 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-2xl shadow-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-on-surface">
            EstateFlow AI Demo Guide
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-low"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-3 text-[13px] text-on-surface-variant">
          <div className="flex items-start gap-2.5">
            <Building2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p>
              <strong className="text-on-surface">Properties Portfolio:</strong> Add, edit, upload images, change listing statuses, or remove Karachi properties saved in Cloud Firestore.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <UserCheck className="w-4 h-4 text-secondary shrink-0 mt-0.5" />
            <p>
              <strong className="text-on-surface">Leads CRM:</strong> Filter buyer leads by New, Contacted, Qualified, or Closed stages, inspect details, and save notes to Cloud Firestore.
            </p>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p>
              <strong className="text-on-surface">Gemini AI Workspace:</strong> Run Strategy Co-Pilot, Lead Qualification, AI Valuation Assistant (Estimate), and Listing Copywriter via the authenticated backend API.
            </p>
          </div>
        </div>
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-primary text-on-primary text-[13px] font-semibold"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}

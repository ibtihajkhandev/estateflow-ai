export type ViewId =
  | 'overview'
  | 'property-portfolio'
  | 'leads-crm'
  | 'ai-broker-assistant'
  | 'deal-analytics'
  | 'agency-settings';

export type LeadStatus = 'Qualified' | 'Contacted' | 'New' | 'Closed';

export type PropertyStatus = 'Active' | 'Pending Offer' | 'Under Offer' | 'Sold';

export type TrendPeriod = 'weeks' | 'months';

export type AiMode = 'chat' | 'qualify_lead' | 'valuation_estimate' | 'draft_listing';

export interface LeadNote {
  id: string;
  timestamp: string;
  author: string;
  channel: 'WhatsApp' | 'Phone' | 'AI' | 'AI Demo' | 'Viewing';
  message: string;
}

export interface Lead {
  id: string;
  ownerId?: string;
  isDemo: boolean;
  initials: string;
  name: string;
  segment: string;
  email: string;
  phone: string;
  targetAsset: string;
  targetSpecs: string;
  zone: string;
  budgetPkrCr: number;
  budgetLabel: string;
  financingNote: string;
  aiMatch: number;
  status: LeadStatus;
  source: string;
  followUpDate?: string;
  lastActivity: string;
  notes: LeadNote[];
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface Property {
  id: string;
  ownerId?: string;
  isDemo: boolean;
  mlsId: string;
  title: string;
  zone: string;
  type: 'Villa' | 'Penthouse' | 'Residence' | 'Commercial';
  beds: number;
  baths: number;
  areaLabel: string;
  specsSummary: string;
  pricePkrCr: number;
  priceLabel: string;
  status: PropertyStatus;
  views: number;
  qualifiedOffers: number;
  escrowNote: string;
  imageUrl?: string;
  imageStoragePath?: string;
  featured: boolean;
  addedAt: string;
  description: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface ActivityEvent {
  id: string;
  ownerId?: string;
  isDemo: boolean;
  title: string;
  timeAgo: string;
  summary: string;
  category: 'qualification' | 'viewing' | 'valuation';
  relatedLeadId?: string;
  relatedPropertyId?: string;
  createdAtMs?: number;
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  timeAgo: string;
  unread: boolean;
  targetView: ViewId;
  leadId?: string;
  propertyId?: string;
  severity?: 'alert' | 'info' | 'success';
}

export interface AgencySettings {
  agencyName: string;
  adminName: string;
  adminRole: string;
  officeLocation: string;
  currencyDisplay: 'PKR Cr';
  aiIntentThreshold: number;
  aiProviderStatus: 'Connected' | 'Not Configured';
  whatsappAutomationConnected: false;
  autoBookViewingsConnected: false;
}

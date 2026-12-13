import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { AuthScreen } from './components/AuthScreen';
import {
  DEFAULT_SETTINGS,
  INITIAL_NOTIFICATIONS,
} from './data/mockData';
import {
  createPropertyRecord,
  deletePropertyRecord,
  seedDemoPropertiesForUser,
  subscribeProperties,
  updatePropertyRecord,
  updatePropertyStatusRecord,
} from './services/firebase/properties';
import {
  addLeadNoteRecord,
  createLeadRecord,
  deleteLeadRecord,
  seedDemoLeadsForUser,
  subscribeLeads,
  updateLeadRecord,
  updateLeadStatusRecord,
} from './services/firebase/leads';
import {
  createActivityRecord,
  subscribeActivities,
} from './services/firebase/activities';
import {
  loadUserSettings,
  saveUserSettings,
} from './services/firebase/settings';
import { uploadPropertyImage } from './services/firebase/storage';
import type {
  ActivityEvent,
  AgencySettings,
  AiMode,
  Lead,
  LeadStatus,
  NotificationItem,
  Property,
  PropertyStatus,
  ViewId,
} from './types';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { OverviewView } from './components/OverviewView';
import { PropertiesView } from './components/PropertiesView';
import { LeadsCrmView } from './components/LeadsCrmView';
import { AiAssistantView } from './components/AiAssistantView';
import { AnalyticsView } from './components/AnalyticsView';
import { SettingsView } from './components/SettingsView';
import {
  ConfirmDeleteLeadModal,
  ConfirmDeleteModal,
  ExportReportModal,
  HelpModal,
  LeadDrawer,
  LeadFormModal,
  PropertyDrawer,
  PropertyFormModal,
  QuickActionModal,
} from './components/Modals';

export default function App() {
  const { user, authReady, logout } = useAuth();
  const [activeView, setActiveView] = useState<ViewId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [properties, setProperties] = useState<Property[]>([]);
  const [propertiesLoading, setPropertiesLoading] = useState(true);
  const [propertiesError, setPropertiesError] = useState<string | null>(null);
  const [seedingDemo, setSeedingDemo] = useState(false);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [leadsError, setLeadsError] = useState<string | null>(null);
  const [seedingLeads, setSeedingLeads] = useState(false);

  const [activities, setActivities] = useState<ActivityEvent[]>([]);
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [settings, setSettings] = useState<AgencySettings>(DEFAULT_SETTINGS);
  const [aiHealth, setAiHealth] = useState<{
    configured: boolean | null;
    model?: string;
  }>({ configured: null });

  useEffect(() => {
    let active = true;
    void fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { aiConfigured?: boolean; model?: string } | null) => {
        if (!active || !data) return;
        setAiHealth({
          configured: Boolean(data.aiConfigured),
          model: data.model,
        });
      })
      .catch(() => {
        if (!active) return;
        setAiHealth({ configured: false });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setProperties([]);
      setPropertiesLoading(false);
      setPropertiesError(null);
      setLeads([]);
      setLeadsLoading(false);
      setLeadsError(null);
      setActivities([]);
      setSettings(DEFAULT_SETTINGS);
      return;
    }

    setPropertiesLoading(true);
    setPropertiesError(null);
    const unsubProps = subscribeProperties(
      user.uid,
      (items) => {
        setProperties(items);
        setPropertiesLoading(false);
      },
      (msg) => {
        setPropertiesError(msg);
        setPropertiesLoading(false);
      }
    );

    setLeadsLoading(true);
    setLeadsError(null);
    const unsubLeads = subscribeLeads(
      user.uid,
      (items) => {
        setLeads(items);
        setLeadsLoading(false);
      },
      (msg) => {
        setLeadsError(msg);
        setLeadsLoading(false);
      }
    );

    const unsubActivities = subscribeActivities(
      user.uid,
      (items) => setActivities(items),
      (msg) => console.warn('Activities sync issue:', msg)
    );

    void loadUserSettings(user.uid)
      .then((loaded) => setSettings(loaded))
      .catch((err) => console.warn('Settings load issue:', err));

    return () => {
      unsubProps();
      unsubLeads();
      unsubActivities();
    };
  }, [authReady, user]);

  const [crmStatusFilter, setCrmStatusFilter] = useState<LeadStatus | 'All'>('All');

  const [propertyFormOpen, setPropertyFormOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState<Property | null>(null);
  const [deletingProperty, setDeletingProperty] = useState<Property | null>(null);

  const [leadFormOpen, setLeadFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [deletingLead, setDeletingLead] = useState<Lead | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [selectedProperty, setSelectedProperty] = useState<Property | null>(null);
  const [quickAction, setQuickAction] = useState<{
    type: 'whatsapp' | 'call';
    lead: Lead;
  } | null>(null);

  const [aiPrefillTask, setAiPrefillTask] = useState<{
    mode: AiMode;
    prompt: string;
  } | null>(null);

  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const handleOpenAddProperty = () => {
    setEditingProperty(null);
    setPropertyFormOpen(true);
  };

  const handleOpenEditProperty = (property: Property) => {
    setSelectedProperty(null);
    setEditingProperty(property);
    setPropertyFormOpen(true);
  };

  const logActivity = (evt: Omit<ActivityEvent, 'id' | 'timeAgo'>) => {
    if (!user) return;
    void createActivityRecord(user.uid, evt).catch((err) => {
      console.warn('Activity write failed:', err);
    });
  };

  const handleSaveProperty = async (
    payload: Omit<Property, 'id' | 'views' | 'addedAt'>,
    existingId?: string,
    imageFile?: File | null
  ) => {
    if (!user) {
      throw new Error('Please sign in to save properties.');
    }

    const targetId = existingId ?? `prop_${Date.now()}`;
    let finalPayload = { ...payload };

    if (imageFile) {
      const uploaded = await uploadPropertyImage(user.uid, targetId, imageFile);
      finalPayload = {
        ...finalPayload,
        imageUrl: uploaded.imageUrl,
        imageStoragePath: uploaded.imageStoragePath,
      };
    }

    if (existingId) {
      await updatePropertyRecord(existingId, finalPayload);
      setSelectedProperty((prev) =>
        prev && prev.id === existingId ? { ...prev, ...finalPayload } : prev
      );
      logActivity({
        isDemo: false,
        title: `Updated Listing · ${finalPayload.mlsId}`,
        summary: `Updated ${finalPayload.title} (${finalPayload.priceLabel}) in Cloud Firestore.`,
        category: 'valuation',
        relatedPropertyId: existingId,
      });
      showToast(`Updated ${finalPayload.mlsId} in Firestore`);
      return;
    }

    await createPropertyRecord(user.uid, targetId, finalPayload);
    logActivity({
      isDemo: false,
      title: `Added Listing · ${finalPayload.mlsId}`,
      summary: `Saved ${finalPayload.title} (${finalPayload.priceLabel}) to Cloud Firestore.`,
      category: 'valuation',
      relatedPropertyId: targetId,
    });
    showToast(`Saved ${finalPayload.mlsId} to Firestore`);
  };

  const handleDeleteProperty = async (propertyId: string) => {
    const target = properties.find((p) => p.id === propertyId);
    try {
      await deletePropertyRecord(propertyId, target?.imageStoragePath);
      setSelectedProperty((prev) => (prev && prev.id === propertyId ? null : prev));
      if (target) {
        logActivity({
          isDemo: false,
          title: `Removed Listing · ${target.mlsId}`,
          summary: `Deleted ${target.title} from Cloud Firestore.`,
          category: 'valuation',
        });
        showToast(`Deleted ${target.mlsId} from Firestore`);
      }
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to delete property.'
      );
    }
  };

  const handlePropertyStatusChange = async (
    propertyId: string,
    status: PropertyStatus
  ) => {
    try {
      await updatePropertyStatusRecord(propertyId, status);
      setSelectedProperty((prev) =>
        prev && prev.id === propertyId ? { ...prev, status } : prev
      );
      showToast(`Property status saved as ${status}`);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to update status.'
      );
    }
  };

  const handleSeedDemoProperties = async () => {
    if (!user || seedingDemo) return;
    setSeedingDemo(true);
    try {
      const count = await seedDemoPropertiesForUser(user.uid);
      showToast(`Loaded ${count} sample Karachi properties into Firestore`);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Failed to load sample properties.'
      );
    } finally {
      setSeedingDemo(false);
    }
  };

  const handleOpenAddLead = () => {
    setEditingLead(null);
    setLeadFormOpen(true);
  };

  const handleOpenEditLead = (lead: Lead) => {
    setSelectedLead(null);
    setEditingLead(lead);
    setLeadFormOpen(true);
  };

  const handleSaveLead = async (
    draft: Omit<Lead, 'id' | 'initials' | 'lastActivity' | 'notes'>,
    existingId?: string
  ) => {
    if (!user) throw new Error('Please sign in to save leads.');
    const authorName =
      user.displayName?.trim() || user.email?.split('@')[0] || settings.adminName;

    if (existingId) {
      await updateLeadRecord(existingId, draft);
      setSelectedLead((prev) =>
        prev && prev.id === existingId ? { ...prev, ...draft } : prev
      );
      logActivity({
        isDemo: false,
        title: `Updated Lead · ${draft.name}`,
        summary: `Updated details for ${draft.name} (${draft.budgetLabel} · ${draft.status}).`,
        category: 'qualification',
        relatedLeadId: existingId,
      });
      showToast(`Updated ${draft.name} in Firestore`);
      return;
    }

    const leadId = `lead_${Date.now()}`;
    await createLeadRecord(user.uid, leadId, authorName, draft);
    logActivity({
      isDemo: false,
      title: `Added Lead · ${draft.name}`,
      summary: `Created buyer lead for ${draft.targetAsset} (${draft.budgetLabel}).`,
      category: 'qualification',
      relatedLeadId: leadId,
    });
    showToast(`Saved ${draft.name} to Firestore`);
  };

  const handleDeleteLead = async (leadId: string) => {
    const target = leads.find((l) => l.id === leadId);
    try {
      await deleteLeadRecord(leadId);
      setSelectedLead((prev) => (prev && prev.id === leadId ? null : prev));
      if (target) {
        logActivity({
          isDemo: false,
          title: `Removed Lead · ${target.name}`,
          summary: `Deleted ${target.name} from Cloud Firestore.`,
          category: 'qualification',
        });
        showToast(`Deleted ${target.name} from Firestore`);
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to delete lead.');
    }
  };

  const handleSeedDemoLeads = async () => {
    if (!user || seedingLeads) return;
    setSeedingLeads(true);
    try {
      const count = await seedDemoLeadsForUser(user.uid);
      showToast(`Loaded ${count} sample buyer leads into Firestore`);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Failed to load sample leads.'
      );
    } finally {
      setSeedingLeads(false);
    }
  };

  const handleLeadStatusChange = async (leadId: string, status: LeadStatus) => {
    try {
      await updateLeadStatusRecord(leadId, status);
      setSelectedLead((prev) =>
        prev && prev.id === leadId
          ? { ...prev, status, lastActivity: 'Just now' }
          : prev
      );
      showToast(`Lead stage saved as ${status}`);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to update lead stage.'
      );
    }
  };

  const handleAddLeadNote = async (
    leadId: string,
    channel: 'WhatsApp' | 'Phone' | 'Viewing',
    message: string
  ) => {
    const target = leads.find((l) => l.id === leadId);
    if (!target || !user) return;
    const authorName =
      user.displayName?.trim() || user.email?.split('@')[0] || settings.adminName;
    const newNote = {
      id: `note_${Date.now()}`,
      timestamp: new Date().toLocaleDateString('en-PK', {
        day: 'numeric',
        month: 'short',
      }),
      author: authorName,
      channel,
      message: message.slice(0, 500),
    };
    try {
      const updatedNotes = await addLeadNoteRecord(leadId, target.notes, newNote);
      setSelectedLead((prev) =>
        prev && prev.id === leadId
          ? { ...prev, lastActivity: 'Just now', notes: updatedNotes }
          : prev
      );
      logActivity({
        isDemo: false,
        title: `${channel} Note Logged · ${target.name}`,
        summary: message.slice(0, 140),
        category: channel === 'Viewing' ? 'viewing' : 'qualification',
        relatedLeadId: leadId,
      });
      showToast(`${channel} note saved to Firestore`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to save note.');
    }
  };

  const handleSaveSettings = async () => {
    if (!user) return;
    try {
      await saveUserSettings(user.uid, settings);
      showToast('Workspace preferences saved to Firestore');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to save preferences.'
      );
    }
  };

  const handleAskAiAboutLead = (lead: Lead) => {
    setSelectedLead(null);
    setAiPrefillTask({
      mode: 'qualify_lead',
      prompt: `Preview qualification for ${lead.name} (${lead.segment}), stated budget ${lead.budgetLabel}, looking for ${lead.targetAsset} in ${lead.zone}.`,
    });
    setActiveView('ai-broker-assistant');
  };

  const handleDraftCopyWithAi = (property: Property) => {
    setSelectedProperty(null);
    setAiPrefillTask({
      mode: 'draft_listing',
      prompt: `Draft sample brochure copy for ${property.title} (${property.mlsId}), asking ${property.priceLabel} in ${property.zone}.`,
    });
    setActiveView('ai-broker-assistant');
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center gap-3 text-on-surface-variant">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
        <span className="text-[13px] font-medium">
          Initializing EstateFlow AI session...
        </span>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  const resolvedUserName =
    user.displayName?.trim() ||
    user.email?.split('@')[0] ||
    settings.adminName;

  const resolvedUserRole = user.email ? user.email : settings.adminRole;

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <Sidebar
        activeView={activeView}
        onNavigate={setActiveView}
        adminName={resolvedUserName}
        adminRole={resolvedUserRole}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenCatalogShortcut={() => {
          setActiveView('property-portfolio');
          showToast('Switched to Properties Portfolio');
        }}
        onLogout={() => {
          void logout();
        }}
      />

      <div className="lg:pl-64 print-full">
        <Header
          activeView={activeView}
          onNavigate={setActiveView}
          adminName={resolvedUserName}
          properties={properties}
          leads={leads}
          notifications={notifications}
          onMarkAllRead={() => {
            setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
            showToast('Demo notifications marked as read');
          }}
          onSelectProperty={(prop) => setSelectedProperty(prop)}
          onSelectLead={(lead) => setSelectedLead(lead)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenHelp={() => setHelpOpen(true)}
        />

        <main className="pt-20 pb-10 px-4 sm:px-6 max-w-[1440px] mx-auto">
          {activeView === 'overview' && (
            <OverviewView
              adminName={resolvedUserName}
              properties={properties}
              leads={leads}
              activities={activities}
              onNavigate={setActiveView}
              onOpenAddListing={handleOpenAddProperty}
              onOpenExport={() => setExportOpen(true)}
              onSelectLead={(lead) => setSelectedLead(lead)}
              onSelectProperty={(prop) => setSelectedProperty(prop)}
              onQuickAction={(type, lead) => setQuickAction({ type, lead })}
              onFilterCrmByStatus={(st) => setCrmStatusFilter(st)}
            />
          )}

          {activeView === 'property-portfolio' && (
            <PropertiesView
              properties={properties}
              loading={propertiesLoading}
              error={propertiesError}
              seedingDemo={seedingDemo}
              onSeedDemoProperties={() => {
                void handleSeedDemoProperties();
              }}
              onOpenAddListing={handleOpenAddProperty}
              onEditProperty={handleOpenEditProperty}
              onRequestDeleteProperty={(prop) => setDeletingProperty(prop)}
              onSelectProperty={(prop) => setSelectedProperty(prop)}
            />
          )}

          {activeView === 'leads-crm' && (
            <LeadsCrmView
              leads={leads}
              loading={leadsLoading}
              error={leadsError}
              seedingDemo={seedingLeads}
              onSeedDemoLeads={() => {
                void handleSeedDemoLeads();
              }}
              initialStatusFilter={crmStatusFilter}
              onStatusFilterChange={setCrmStatusFilter}
              onOpenAddLead={handleOpenAddLead}
              onEditLead={handleOpenEditLead}
              onRequestDeleteLead={(lead) => setDeletingLead(lead)}
              onSelectLead={(lead) => setSelectedLead(lead)}
              onStatusChange={(id, st) => {
                void handleLeadStatusChange(id, st);
              }}
              onQuickAction={(type, lead) => setQuickAction({ type, lead })}
              onAskAiAboutLead={handleAskAiAboutLead}
            />
          )}

          {activeView === 'ai-broker-assistant' && (
            <AiAssistantView
              properties={properties}
              leads={leads}
              activities={activities}
              aiIntentThreshold={settings.aiIntentThreshold}
              aiConfigured={aiHealth.configured}
              aiModel={aiHealth.model}
              prefillTask={aiPrefillTask}
              onClearPrefill={() => setAiPrefillTask(null)}
              onLogActivity={logActivity}
            />
          )}

          {activeView === 'deal-analytics' && (
            <AnalyticsView
              properties={properties}
              leads={leads}
              aiIntentThreshold={settings.aiIntentThreshold}
              onOpenExport={() => setExportOpen(true)}
            />
          )}

          {activeView === 'agency-settings' && (
            <SettingsView
              settings={settings}
              aiConfigured={aiHealth.configured}
              aiModel={aiHealth.model}
              onUpdateSettings={(patch) =>
                setSettings((prev) => ({ ...prev, ...patch }))
              }
              onSaveSettings={handleSaveSettings}
            />
          )}
        </main>
      </div>

      {/* Drawers & Modals */}
      <PropertyFormModal
        open={propertyFormOpen}
        editingProperty={editingProperty}
        onClose={() => {
          setPropertyFormOpen(false);
          setEditingProperty(null);
        }}
        onSave={handleSaveProperty}
      />
      <ConfirmDeleteModal
        property={deletingProperty}
        onClose={() => setDeletingProperty(null)}
        onConfirm={(id) => {
          void handleDeleteProperty(id);
        }}
      />
      <LeadFormModal
        open={leadFormOpen}
        editingLead={editingLead}
        onClose={() => {
          setLeadFormOpen(false);
          setEditingLead(null);
        }}
        onSave={handleSaveLead}
      />
      <ConfirmDeleteLeadModal
        lead={deletingLead}
        onClose={() => setDeletingLead(null)}
        onConfirm={(id) => {
          void handleDeleteLead(id);
        }}
      />
      <LeadDrawer
        lead={selectedLead}
        onClose={() => setSelectedLead(null)}
        onStatusChange={(id, st) => {
          void handleLeadStatusChange(id, st);
        }}
        onEditLead={handleOpenEditLead}
        onRequestDeleteLead={(lead) => {
          setSelectedLead(null);
          setDeletingLead(lead);
        }}
        onAddNote={(id, ch, msg) => {
          void handleAddLeadNote(id, ch, msg);
        }}
        onAskAiAboutLead={handleAskAiAboutLead}
      />
      <PropertyDrawer
        property={selectedProperty}
        onClose={() => setSelectedProperty(null)}
        onStatusChange={handlePropertyStatusChange}
        onEditProperty={handleOpenEditProperty}
        onRequestDeleteProperty={(prop) => {
          setSelectedProperty(null);
          setDeletingProperty(prop);
        }}
        onDraftCopyWithAi={handleDraftCopyWithAi}
      />
      <QuickActionModal
        action={quickAction}
        onClose={() => setQuickAction(null)}
        onConfirm={(id, ch, msg) => {
          void handleAddLeadNote(id, ch, msg);
        }}
      />
      <ExportReportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        properties={properties}
        leads={leads}
      />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />

      {/* Action Confirmation Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 px-4 py-2.5 bg-on-surface text-on-primary rounded-xl text-[13px] font-medium shadow-xl flex items-center gap-2.5 border border-white/10"
        >
          <CheckCircle2 className="w-4 h-4 text-secondary-container shrink-0" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-white/70 hover:text-white ml-1"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

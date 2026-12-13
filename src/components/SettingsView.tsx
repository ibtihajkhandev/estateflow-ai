import { useState } from 'react';
import { CheckCircle2, Info, Loader2, Lock } from 'lucide-react';
import type { AgencySettings } from '../types';

interface SettingsViewProps {
  settings: AgencySettings;
  aiConfigured?: boolean | null;
  aiModel?: string;
  onUpdateSettings: (patch: Partial<AgencySettings>) => void;
  onSaveSettings: () => Promise<void>;
}

export function SettingsView({
  settings,
  aiConfigured = null,
  aiModel,
  onUpdateSettings,
  onSaveSettings,
}: SettingsViewProps) {
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await onSaveSettings();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <h1 className="font-display text-[26px] font-semibold text-on-surface tracking-tight">
          Agency Settings (Demo Configuration)
        </h1>
        <p className="text-[14px] text-on-surface-variant">
          Manage agency profile details, demo AI threshold, and integration status
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Agency Identity */}
        <div className="p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs space-y-4">
          <h2 className="font-display text-[17px] font-semibold text-on-surface">
            Agency Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Agency Name
              </label>
              <input
                value={settings.agencyName}
                onChange={(e) => onUpdateSettings({ agencyName: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Admin Profile Name (Demo)
              </label>
              <input
                value={settings.adminName}
                onChange={(e) => onUpdateSettings({ adminName: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Admin Role Label
              </label>
              <input
                value={settings.adminRole}
                onChange={(e) => onUpdateSettings({ adminRole: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-on-surface-variant mb-1">
                Target Market Location
              </label>
              <input
                value={settings.officeLocation}
                onChange={(e) => onUpdateSettings({ officeLocation: e.target.value })}
                className="w-full h-10 px-3 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
              />
            </div>
          </div>
        </div>

        {/* AI Provider Status & Qualification Threshold */}
        <div className="p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-outline-variant">
            <div>
              <h2 className="font-display text-[17px] font-semibold text-on-surface">
                AI Provider Status
              </h2>
              <p className="text-[13px] text-on-surface-variant">
                Gemini AI runs server-side via Express. API keys are managed strictly through server environment secrets.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant font-mono text-[12px] font-semibold text-secondary self-start sm:self-auto whitespace-nowrap">
              <Info className="w-3.5 h-3.5" />
              <span>
                {aiConfigured === true
                  ? `Connected${aiModel ? ` · ${aiModel}` : ''}`
                  : aiConfigured === false
                  ? 'Not Configured'
                  : 'Checking...'}
              </span>
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h3 className="font-display text-[15px] font-semibold text-on-surface">
                AI Qualification Threshold
              </h3>
              <p className="text-[13px] text-on-surface-variant">
                Passed as context to Gemini Lead Qualification in AI Assistant
              </p>
            </div>
            <span className="font-mono text-[13px] font-bold text-secondary tabular-nums">
              {settings.aiIntentThreshold}+ Score
            </span>
          </div>

          <div>
            <input
              type="range"
              min={70}
              max={95}
              value={settings.aiIntentThreshold}
              onChange={(e) =>
                onUpdateSettings({ aiIntentThreshold: Number(e.target.value) })
              }
              aria-label="AI Qualification Threshold Demo Setting"
              className="w-full accent-primary cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono text-outline mt-1 tabular-nums">
              <span>70 (Broad Demo)</span>
              <span>85 (Standard Demo)</span>
              <span>95 (Strict Demo)</span>
            </div>
          </div>
        </div>

        {/* External Automations (Explicitly Disabled / Not Connected) */}
        <div className="p-6 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs space-y-4">
          <div>
            <h2 className="font-display text-[17px] font-semibold text-on-surface">
              Messaging &amp; Scheduling Integrations
            </h2>
            <p className="text-[13px] text-on-surface-variant">
              External automation channels are disabled until backend services are connected.
            </p>
          </div>

          <div className="divide-y divide-outline-variant/60">
            <div className="py-3.5 flex items-center justify-between gap-4 opacity-80">
              <div>
                <div className="text-[13px] font-semibold text-on-surface flex items-center gap-2">
                  <span>WhatsApp Automation</span>
                  <span className="font-mono text-[11px] text-outline font-medium">
                    Not Connected
                  </span>
                </div>
                <div className="text-[12px] text-on-surface-variant">
                  Automated WhatsApp messaging is not connected in this portfolio MVP.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={false}
                disabled
                aria-label="WhatsApp Automation Not Connected"
                className="w-11 h-6 rounded-full bg-outline-variant p-0.5 shrink-0 cursor-not-allowed flex items-center"
              >
                <span className="block w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
            </div>

            <div className="py-3.5 flex items-center justify-between gap-4 opacity-80">
              <div>
                <div className="text-[13px] font-semibold text-on-surface flex items-center gap-2">
                  <span>Automatic Viewing Bookings</span>
                  <span className="font-mono text-[11px] text-outline font-medium">
                    Not Connected
                  </span>
                </div>
                <div className="text-[12px] text-on-surface-variant">
                  Calendar and automated property viewing confirmations are not connected.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={false}
                disabled
                aria-label="Automatic Viewing Bookings Not Connected"
                className="w-11 h-6 rounded-full bg-outline-variant p-0.5 shrink-0 cursor-not-allowed flex items-center"
              >
                <span className="block w-5 h-5 rounded-full bg-white shadow-xs" />
              </button>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-surface-container-low border border-outline-variant text-[12px] text-on-surface-variant flex items-center gap-2">
            <Lock className="w-4 h-4 text-outline shrink-0" />
            <span>
              No external CRM, WhatsApp webhook, or AI API keys are stored or requested in the browser.
            </span>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-primary hover:bg-tertiary disabled:opacity-60 text-on-primary text-[13px] font-semibold shadow-sm transition-colors"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            <span>{saving ? 'Saving Preferences...' : 'Save Preferences'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

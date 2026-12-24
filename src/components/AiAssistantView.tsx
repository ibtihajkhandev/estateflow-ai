import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  FileEdit,
  Loader2,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { ActivityEvent, AiMode, Lead, LeadStatus, Property } from '../types';

export interface AiQualificationSavePayload {
  intentScore: number;
  recommendedStatus?: LeadStatus;
  summary: string;
  nextAction: string;
  matchedMlsIds: string[];
  financingReadiness: string;
}

interface AiAssistantViewProps {
  properties: Property[];
  leads: Lead[];
  activities: ActivityEvent[];
  aiIntentThreshold: number;
  aiConfigured: boolean | null;
  aiModel?: string;
  prefillTask?: {
    mode: AiMode;
    prompt: string;
    leadId?: string;
    propertyId?: string;
  } | null;
  onClearPrefill: () => void;
  onLogActivity: (event: Omit<ActivityEvent, 'id' | 'timeAgo'>) => void;
  onApplyQualification: (
    leadId: string,
    payload: AiQualificationSavePayload
  ) => Promise<void>;
  onApplyListingCopy: (propertyId: string, copyText: string) => Promise<void>;
}

interface StructuredQualification {
  intentScore: number;
  tier: string;
  recommendedStatus: string;
  financingReadiness: string;
  matchedMlsIds: string[];
  summary: string;
  nextAction: string;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  structured?: StructuredQualification;
  mode: AiMode;
  model?: string;
  suggestedLeadId?: string;
  suggestedPropertyId?: string;
}

const VALID_LEAD_STATUSES: LeadStatus[] = ['New', 'Contacted', 'Qualified', 'Closed'];

function parseLeadStatus(raw?: string): LeadStatus | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  return VALID_LEAD_STATUSES.find(
    (s) => s.toLowerCase() === trimmed.toLowerCase()
  );
}

const MAX_PROMPT_LENGTH = 4000;

const MODE_OPTIONS: {
  id: AiMode;
  label: string;
  icon: typeof Sparkles;
  placeholder: string;
  samplePrompts: string[];
}[] = [
  {
    id: 'chat',
    label: 'Strategy Co-Pilot',
    icon: Sparkles,
    placeholder:
      'Ask Gemini about your live portfolio, buyer matching, or pipeline priorities...',
    samplePrompts: [
      'Summarize my current pipeline stages and active Karachi inventory.',
      'Which active property matches my highest-intent lead best?',
    ],
  },
  {
    id: 'qualify_lead',
    label: 'Lead Qualification',
    icon: ShieldCheck,
    placeholder:
      'Paste a buyer inquiry (location, budget in PKR Cr, timeline) for structured Gemini qualification...',
    samplePrompts: [
      'Buyer Inquiry: Budget PKR 14.0 Cr, seeking 1,000 Sq Yards villa in DHA Phase 6 within 60 days.',
      'Inquiry: Looking for a 4-bed sea-view apartment in Clifton Block 2 under PKR 17 Cr.',
    ],
  },
  {
    id: 'valuation_estimate',
    label: 'AI Valuation Assistant (Estimate)',
    icon: BarChart3,
    placeholder:
      'Enter a Karachi location and property type for an illustrative estimate from your catalog...',
    samplePrompts: [
      'Provide an illustrative asking range for a 1,000 Sq Yards villa in DHA Phase 6 based on my portfolio.',
      'Compare asking prices across my current listings in DHA Phase 6 vs Clifton Block 2.',
    ],
  },
  {
    id: 'draft_listing',
    label: 'Listing Copywriter',
    icon: FileEdit,
    placeholder:
      'Describe a property or reference ID to generate brochure copy and a WhatsApp teaser...',
    samplePrompts: [
      'Draft concise brochure copy and a short WhatsApp teaser for my highest-priced active listing.',
      'Write a clean listing description for a modern villa in DHA Phase 8.',
    ],
  },
];

export function AiAssistantView({
  properties,
  leads,
  activities,
  aiIntentThreshold,
  aiConfigured,
  aiModel,
  prefillTask,
  onClearPrefill,
  onLogActivity,
  onApplyQualification,
  onApplyListingCopy,
}: AiAssistantViewProps) {
  const { getIdToken } = useAuth();
  const [mode, setMode] = useState<AiMode>('chat');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastRequest, setLastRequest] = useState<{
    prompt: string;
    mode: AiMode;
  } | null>(null);
  const [activeContextLeadId, setActiveContextLeadId] = useState<string | undefined>();
  const [activeContextPropertyId, setActiveContextPropertyId] = useState<
    string | undefined
  >();
  const [selectedLeadByTurn, setSelectedLeadByTurn] = useState<Record<string, string>>(
    {}
  );
  const [selectedPropertyByTurn, setSelectedPropertyByTurn] = useState<
    Record<string, string>
  >({});
  const [applyStageByTurn, setApplyStageByTurn] = useState<Record<string, boolean>>(
    {}
  );
  const [savingTurnId, setSavingTurnId] = useState<string | null>(null);
  const [savedTurnLabels, setSavedTurnLabels] = useState<Record<string, string>>({});
  const [copiedTurnId, setCopiedTurnId] = useState<string | null>(null);
  const [turns, setTurns] = useState<ChatTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      mode: 'chat',
      text: 'Welcome to EstateFlow AI Assistant. Requests are sent securely to the server-side Gemini API using your current Firestore portfolio and leads as context. Choose a workflow mode above to begin.',
    },
  ]);

  useEffect(() => {
    if (prefillTask) {
      setMode(prefillTask.mode);
      setInput(prefillTask.prompt);
      setActiveContextLeadId(prefillTask.leadId);
      setActiveContextPropertyId(prefillTask.propertyId);
      onClearPrefill();
    }
  }, [prefillTask, onClearPrefill]);

  const handleCopyTurn = async (turn: ChatTurn) => {
    const content = turn.structured
      ? `Intent Score: ${turn.structured.intentScore}/100 (${turn.structured.tier} · ${turn.structured.recommendedStatus})\n\n${turn.structured.summary}\n\nFinancing: ${turn.structured.financingReadiness}\n${
          turn.structured.matchedMlsIds.length > 0
            ? `Matched IDs: ${turn.structured.matchedMlsIds.join(', ')}\n`
            : ''
        }Next Action: ${turn.structured.nextAction}`
      : turn.text;

    try {
      await navigator.clipboard.writeText(content);
      setCopiedTurnId(turn.id);
      setTimeout(() => {
        setCopiedTurnId((curr) => (curr === turn.id ? null : curr));
      }, 2000);
    } catch {
      setErrorMessage('Clipboard access blocked by browser. Please select and copy manually.');
    }
  };

  const handleSaveQualification = async (turn: ChatTurn) => {
    if (!turn.structured || savingTurnId) return;
    const targetLeadId =
      selectedLeadByTurn[turn.id] || turn.suggestedLeadId || leads[0]?.id;
    if (!targetLeadId) {
      setErrorMessage('Add a buyer lead in Leads CRM before saving this qualification.');
      return;
    }
    const updateStage = applyStageByTurn[turn.id] ?? true;
    const parsedStatus = parseLeadStatus(turn.structured.recommendedStatus);

    setErrorMessage(null);
    setSavingTurnId(turn.id);
    try {
      await onApplyQualification(targetLeadId, {
        intentScore: turn.structured.intentScore,
        recommendedStatus: updateStage ? parsedStatus : undefined,
        summary: turn.structured.summary,
        nextAction: turn.structured.nextAction,
        matchedMlsIds: turn.structured.matchedMlsIds,
        financingReadiness: turn.structured.financingReadiness,
      });
      setSavedTurnLabels((prev) => ({
        ...prev,
        [turn.id]: 'Saved to Lead',
      }));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to save qualification to lead.'
      );
    } finally {
      setSavingTurnId(null);
    }
  };

  const handleSaveListingCopy = async (turn: ChatTurn) => {
    if (!turn.text.trim() || savingTurnId) return;
    const targetPropId =
      selectedPropertyByTurn[turn.id] || turn.suggestedPropertyId || properties[0]?.id;
    if (!targetPropId) {
      setErrorMessage('Add a property listing before applying generated copy.');
      return;
    }

    setErrorMessage(null);
    setSavingTurnId(turn.id);
    try {
      await onApplyListingCopy(targetPropId, turn.text);
      setSavedTurnLabels((prev) => ({
        ...prev,
        [turn.id]: 'Applied to Listing',
      }));
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to update property description.'
      );
    } finally {
      setSavingTurnId(null);
    }
  };

  const activeModeConfig =
    MODE_OPTIONS.find((m) => m.id === mode) ?? MODE_OPTIONS[0];

  const runGeminiAi = async (
    promptText: string,
    selectedMode: AiMode,
    isRetry = false
  ) => {
    const trimmed = promptText.trim();
    if (!trimmed) {
      setErrorMessage('Please enter a prompt before running Gemini AI.');
      return;
    }
    if (trimmed.length > MAX_PROMPT_LENGTH) {
      setErrorMessage(
        `Prompt must be under ${MAX_PROMPT_LENGTH} characters (currently ${trimmed.length}).`
      );
      return;
    }
    if (loading) return;

    setErrorMessage(null);
    setLoading(true);
    setLastRequest({ prompt: trimmed, mode: selectedMode });

    if (!isRetry) {
      setTurns((prev) => [
        ...prev,
        {
          id: `u-${Date.now()}`,
          role: 'user',
          text: trimmed,
          mode: selectedMode,
        },
      ]);
      setInput('');
    }

    try {
      const idToken = await getIdToken(isRetry);
      if (!idToken) {
        throw new Error('Authentication session missing. Please sign in again.');
      }

      const compactContext = {
        aiIntentThreshold,
        properties: properties.slice(0, 40).map((p) => ({
          mlsId: p.mlsId,
          title: p.title,
          zone: p.zone,
          type: p.type,
          status: p.status,
          pricePkrCr: p.pricePkrCr,
          priceLabel: p.priceLabel,
          areaLabel: p.areaLabel,
          specsSummary: p.specsSummary,
        })),
        leads: leads.slice(0, 40).map((l) => ({
          name: l.name,
          segment: l.segment,
          zone: l.zone,
          budgetLabel: l.budgetLabel,
          targetAsset: l.targetAsset,
          status: l.status,
          aiMatch: l.aiMatch,
          source: l.source,
        })),
      };

      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          mode: selectedMode,
          prompt: trimmed,
          context: compactContext,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        text?: string;
        model?: string;
        structured?: StructuredQualification;
      };

      if (!res.ok) {
        throw new Error(
          data.error || `Gemini AI request failed with status ${res.status}.`
        );
      }

      const matchedLead =
        leads.find((l) => l.id === activeContextLeadId) ||
        leads.find((l) => trimmed.toLowerCase().includes(l.name.toLowerCase()));
      const matchedProp =
        properties.find((p) => p.id === activeContextPropertyId) ||
        properties.find(
          (p) =>
            trimmed.toLowerCase().includes(p.mlsId.toLowerCase()) ||
            trimmed.toLowerCase().includes(p.title.toLowerCase())
        );

      const newTurnId = `a-${Date.now()}`;
      setTurns((prev) => [
        ...prev,
        {
          id: newTurnId,
          role: 'assistant',
          text: data.text ?? '',
          structured: data.structured,
          mode: selectedMode,
          model: data.model,
          suggestedLeadId: matchedLead?.id,
          suggestedPropertyId: matchedProp?.id,
        },
      ]);
      if (matchedLead) {
        setSelectedLeadByTurn((prev) => ({ ...prev, [newTurnId]: matchedLead.id }));
      }
      if (matchedProp) {
        setSelectedPropertyByTurn((prev) => ({
          ...prev,
          [newTurnId]: matchedProp.id,
        }));
      }

      onLogActivity({
        isDemo: false,
        title:
          selectedMode === 'qualify_lead'
            ? 'Gemini AI Lead Qualification'
            : selectedMode === 'valuation_estimate'
            ? 'Gemini AI Valuation Estimate'
            : selectedMode === 'draft_listing'
            ? 'Gemini AI Listing Copy Drafted'
            : 'Gemini AI Strategy Response',
        summary: trimmed.slice(0, 120),
        category:
          selectedMode === 'qualify_lead'
            ? 'qualification'
            : selectedMode === 'valuation_estimate'
            ? 'valuation'
            : 'viewing',
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to reach Gemini AI. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runGeminiAi(input, mode);
  };

  const statusBadgeText =
    aiConfigured === true
      ? `Gemini AI · Connected${aiModel ? ` (${aiModel})` : ''}`
      : aiConfigured === false
      ? 'Gemini AI · Key Missing'
      : 'Checking AI Status...';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] font-semibold text-on-surface tracking-tight">
            AI Assistant
          </h1>
          <p className="text-[14px] text-on-surface-variant">
            Server-side Gemini AI for lead qualification, illustrative estimates, and listing copywriting
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[12px] font-semibold self-start sm:self-auto whitespace-nowrap ${
            aiConfigured === false
              ? 'bg-error-container/40 border-error/25 text-error'
              : 'bg-secondary/10 border-secondary/20 text-secondary'
          }`}
        >
          {aiConfigured === false ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 shrink-0" />
          )}
          <span>{statusBadgeText}</span>
        </div>
      </div>

      {/* Mode Selector */}
      <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 bg-surface-container-low border border-outline-variant rounded-xl self-start">
        {MODE_OPTIONS.map((opt) => {
          const Icon = opt.icon;
          const active = mode === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setMode(opt.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:bg-surface-container-lowest hover:text-on-surface'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{opt.label}</span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Main Gemini AI Workspace */}
        <div className="xl:col-span-2 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs flex flex-col min-h-[540px]">
          {/* Quick Prompts Strip */}
          <div className="px-5 py-3 border-b border-outline-variant flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-outline mr-1">
              Quick Prompts:
            </span>
            {activeModeConfig.samplePrompts.map((sample, idx) => (
              <button
                key={idx}
                type="button"
                disabled={loading}
                onClick={() => {
                  void runGeminiAi(sample, mode);
                }}
                className="text-left text-[12px] px-2.5 py-1 rounded-md bg-surface-container-low hover:bg-surface-container disabled:opacity-50 text-on-surface-variant transition-colors line-clamp-1 max-w-xs"
              >
                {sample}
              </button>
            ))}
          </div>

          {/* Conversation History */}
          <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[440px]">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex ${
                  turn.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-[13px] leading-relaxed ${
                    turn.role === 'user'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low text-on-surface border border-outline-variant/60'
                  }`}
                >
                  {turn.role === 'assistant' && (
                    <div className="flex items-center justify-between gap-3 mb-1.5">
                      <div className="text-[10px] font-mono font-semibold uppercase tracking-wider text-secondary">
                        {turn.id === 'welcome'
                          ? 'EstateFlow AI Workspace'
                          : `Gemini AI${turn.model ? ` · ${turn.model}` : ''}${
                              turn.mode === 'valuation_estimate'
                                ? ' · Illustrative Estimate'
                                : ''
                            }`}
                      </div>
                      {turn.id !== 'welcome' && (
                        <button
                          type="button"
                          onClick={() => {
                            void handleCopyTurn(turn);
                          }}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors shrink-0"
                          title="Copy response"
                        >
                          {copiedTurnId === turn.id ? (
                            <>
                              <Check className="w-3 h-3 text-secondary" />
                              <span className="text-secondary">Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {turn.structured ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-outline-variant">
                        <div className="inline-flex items-center gap-2 font-display font-bold text-[15px] text-secondary tabular-nums">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            Intent Score: {turn.structured.intentScore}/100
                          </span>
                        </div>
                        <span className="font-mono text-[12px] font-semibold text-primary">
                          {turn.structured.tier} · {turn.structured.recommendedStatus}
                        </span>
                      </div>
                      <p>{turn.structured.summary}</p>
                      <div className="text-[12px] text-on-surface-variant space-y-1">
                        <div>
                          <strong className="text-on-surface">
                            Financing (Unverified):
                          </strong>{' '}
                          {turn.structured.financingReadiness}
                        </div>
                        {turn.structured.matchedMlsIds.length > 0 && (
                          <div>
                            <strong className="text-on-surface">
                              Matched Portfolio IDs:
                            </strong>{' '}
                            <span className="font-mono">
                              {turn.structured.matchedMlsIds.join(', ')}
                            </span>
                          </div>
                        )}
                        <div>
                          <strong className="text-on-surface">
                            Suggested Follow-Up:
                          </strong>{' '}
                          {turn.structured.nextAction}
                        </div>
                      </div>

                      {leads.length > 0 && (
                        <div className="pt-2.5 mt-2 border-t border-outline-variant/80 flex flex-col gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label="Select lead to save AI qualification"
                              value={
                                selectedLeadByTurn[turn.id] ??
                                turn.suggestedLeadId ??
                                leads[0]?.id ??
                                ''
                              }
                              onChange={(e) =>
                                setSelectedLeadByTurn((prev) => ({
                                  ...prev,
                                  [turn.id]: e.target.value,
                                }))
                              }
                              className="h-8 px-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-[12px] text-on-surface flex-1 min-w-[160px]"
                            >
                              {leads.map((l) => (
                                <option key={l.id} value={l.id}>
                                  {l.name} ({l.zone})
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              disabled={
                                savingTurnId === turn.id ||
                                Boolean(savedTurnLabels[turn.id])
                              }
                              onClick={() => {
                                void handleSaveQualification(turn);
                              }}
                              className={`h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                                savedTurnLabels[turn.id]
                                  ? 'bg-secondary/15 text-secondary border border-secondary/25'
                                  : 'bg-secondary hover:bg-secondary/90 text-white disabled:opacity-60'
                              }`}
                            >
                              {savingTurnId === turn.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : savedTurnLabels[turn.id] ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {savedTurnLabels[turn.id] ?? 'Save to Lead'}
                              </span>
                            </button>
                          </div>

                          {parseLeadStatus(turn.structured.recommendedStatus) && (
                            <label className="inline-flex items-center gap-1.5 text-[11px] text-on-surface-variant cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={applyStageByTurn[turn.id] ?? true}
                                onChange={(e) =>
                                  setApplyStageByTurn((prev) => ({
                                    ...prev,
                                    [turn.id]: e.target.checked,
                                  }))
                                }
                                className="rounded border-outline-variant text-secondary focus:ring-secondary/30"
                              />
                              <span>
                                Also update stage to{' '}
                                <strong className="text-on-surface">
                                  {parseLeadStatus(turn.structured.recommendedStatus)}
                                </strong>
                              </span>
                            </label>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="whitespace-pre-wrap">{turn.text}</div>

                      {turn.role === 'assistant' &&
                        turn.id !== 'welcome' &&
                        turn.mode === 'draft_listing' &&
                        properties.length > 0 && (
                          <div className="pt-2.5 border-t border-outline-variant/80 flex flex-wrap items-center gap-2">
                            <select
                              aria-label="Select property to apply listing copy"
                              value={
                                selectedPropertyByTurn[turn.id] ??
                                turn.suggestedPropertyId ??
                                properties[0]?.id ??
                                ''
                              }
                              onChange={(e) =>
                                setSelectedPropertyByTurn((prev) => ({
                                  ...prev,
                                  [turn.id]: e.target.value,
                                }))
                              }
                              className="h-8 px-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant text-[12px] text-on-surface flex-1 min-w-[180px]"
                            >
                              {properties.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.mlsId} · {p.title}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              disabled={
                                savingTurnId === turn.id ||
                                Boolean(savedTurnLabels[turn.id])
                              }
                              onClick={() => {
                                void handleSaveListingCopy(turn);
                              }}
                              className={`h-8 px-3 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                                savedTurnLabels[turn.id]
                                  ? 'bg-secondary/15 text-secondary border border-secondary/25'
                                  : 'bg-primary hover:bg-tertiary text-on-primary disabled:opacity-60'
                              }`}
                            >
                              {savingTurnId === turn.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : savedTurnLabels[turn.id] ? (
                                <Check className="w-3.5 h-3.5" />
                              ) : (
                                <Save className="w-3.5 h-3.5" />
                              )}
                              <span>
                                {savedTurnLabels[turn.id] ?? 'Apply to Description'}
                              </span>
                            </button>
                          </div>
                        )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-[13px] text-on-surface-variant">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
                <span>Waiting for Gemini AI response...</span>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-error-container/35 border border-error/25 text-error text-[13px] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
                {lastRequest && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      void runGeminiAi(lastRequest.prompt, lastRequest.mode, true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-error/30 text-error hover:bg-error-container/40 text-[12px] font-semibold shrink-0 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form
            onSubmit={handleSubmit}
            className="p-4 border-t border-outline-variant flex items-center gap-3"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={MAX_PROMPT_LENGTH}
              placeholder={activeModeConfig.placeholder}
              className="flex-1 h-10 px-3.5 rounded-lg bg-surface border border-outline-variant text-[13px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="h-10 px-4 rounded-lg bg-primary hover:bg-tertiary disabled:opacity-50 text-on-primary text-[13px] font-semibold inline-flex items-center gap-2 shrink-0 transition-colors"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>Run AI</span>
            </button>
          </form>
        </div>

        {/* Right: Recent AI & Workspace Activity Log */}
        <div className="p-5 bg-surface-container-lowest border border-outline-variant rounded-xl shadow-xs space-y-4">
          <div>
            <h2 className="font-display text-[16px] font-semibold text-on-surface">
              Recent Activity Log
            </h2>
            <p className="text-[12px] text-on-surface-variant">
              Saved in Cloud Firestore for your workspace
            </p>
          </div>
          <div className="space-y-3">
            {activities.length === 0 ? (
              <p className="text-[12px] text-on-surface-variant py-4">
                No activity logged yet. Run a Gemini AI prompt to record your first event.
              </p>
            ) : (
              activities.slice(0, 6).map((act) => (
                <div
                  key={act.id}
                  className="p-3 rounded-xl bg-surface-container-low space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-on-surface truncate">
                      {act.title}
                    </span>
                    <span className="font-mono text-[11px] text-outline shrink-0 tabular-nums">
                      {act.timeAgo}
                    </span>
                  </div>
                  <p className="text-[12px] text-on-surface-variant leading-snug">
                    {act.summary}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_PROMPT_LENGTH = 4000;
const MAX_CONTEXT_ITEMS = 40;
const AI_RATE_LIMIT_MAX = 15;
const AI_RATE_LIMIT_WINDOW_MS = 60 * 1000;

const aiRequestBuckets = new Map<string, { count: number; resetAt: number }>();

type AiMode = 'chat' | 'qualify_lead' | 'valuation_estimate' | 'draft_listing';

const VALID_MODES = new Set<AiMode>([
  'chat',
  'qualify_lead',
  'valuation_estimate',
  'draft_listing',
]);

interface AuthenticatedRequest extends Request {
  firebaseUid?: string;
  firebaseEmail?: string;
}

function getConfiguredModel(): string {
  const fromEnv = process.env.GEMINI_MODEL?.trim();
  if (fromEnv && fromEnv.startsWith('gemini-')) {
    return fromEnv;
  }
  return 'gemini-3.8-flash';
}

function isValidProjectId(id: string): boolean {
  return (
    /^[a-z0-9-]+$/.test(id) &&
    id.length >= 6 &&
    !/^(your|my|replace|change|enter|todo|test|placeholder)/i.test(id) &&
    !/(YOUR_|MY_|REPLACE_)/i.test(id)
  );
}

function getFirebaseProjectId(): string | undefined {
  // Prefer provisioned firebase-config.json so placeholder env secrets never override it
  const configPath = path.resolve(__dirname, 'firebase-config.json');
  if (fs.existsSync(configPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
        projectId?: string;
      };
      if (parsed.projectId && isValidProjectId(parsed.projectId.trim())) {
        return parsed.projectId.trim();
      }
    } catch (err) {
      console.warn('Unable to read firebase-config.json:', err);
    }
  }

  const envId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (envId && isValidProjectId(envId)) {
    return envId;
  }

  return undefined;
}

function ensureFirebaseAdminInitialized(): void {
  if (getApps().length > 0) {
    getApp();
    return;
  }
  const projectId = getFirebaseProjectId();
  if (projectId) {
    initializeApp({ projectId });
  } else {
    console.warn(
      'Firebase projectId not found; token verification will fail until configured.'
    );
  }
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Empty Bearer token.' });
    return;
  }

  if (getApps().length === 0) {
    res.status(503).json({
      error: 'Authentication verifier is not configured on the server.',
    });
    return;
  }

  try {
    // Verify Firebase ID token signature, issuer, audience, and expiry
    const decoded = await getAuth().verifyIdToken(token);
    req.firebaseUid = decoded.uid;
    req.firebaseEmail = decoded.email;
    next();
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code: unknown }).code)
        : 'unknown';
    console.warn(`Firebase ID token verification failed (${code})`);
    res.status(401).json({
      error: 'Invalid or expired authentication session. Please sign in again.',
    });
  }
}

function aiRateLimiter(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const key = req.firebaseUid || req.ip || 'anonymous';
  const now = Date.now();
  if (aiRequestBuckets.size > 500) {
    for (const [k, v] of aiRequestBuckets.entries()) {
      if (now >= v.resetAt) aiRequestBuckets.delete(k);
    }
  }
  const bucket = aiRequestBuckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    aiRequestBuckets.set(key, { count: 1, resetAt: now + AI_RATE_LIMIT_WINDOW_MS });
    next();
    return;
  }

  if (bucket.count >= AI_RATE_LIMIT_MAX) {
    const retryAfterSec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    res.status(429).json({
      error: `Rate limit exceeded. Please wait ${retryAfterSec}s before sending another AI request.`,
    });
    return;
  }

  bucket.count += 1;
  next();
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add it to your environment variables to enable Gemini AI.'
    );
  }
  return new GoogleGenAI({ apiKey });
}

function sanitizeContext(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;

  const sanitizeArray = (val: unknown, fields: string[]) => {
    if (!Array.isArray(val)) return [];
    return val.slice(0, MAX_CONTEXT_ITEMS).map((item) => {
      if (!item || typeof item !== 'object') return {};
      const record = item as Record<string, unknown>;
      const compact: Record<string, unknown> = {};
      for (const key of fields) {
        const v = record[key];
        if (typeof v === 'string') compact[key] = v.slice(0, 300);
        else if (typeof v === 'number' || typeof v === 'boolean') compact[key] = v;
      }
      return compact;
    });
  };

  const threshold =
    typeof obj.aiIntentThreshold === 'number' && Number.isFinite(obj.aiIntentThreshold)
      ? Math.min(100, Math.max(0, Math.round(obj.aiIntentThreshold)))
      : 80;

  return {
    market: 'Karachi, Pakistan (PKR)',
    aiIntentThreshold: threshold,
    properties: sanitizeArray(obj.properties, [
      'mlsId',
      'title',
      'zone',
      'type',
      'status',
      'pricePkrCr',
      'priceLabel',
      'areaLabel',
      'specsSummary',
    ]),
    leads: sanitizeArray(obj.leads, [
      'name',
      'segment',
      'zone',
      'budgetLabel',
      'targetAsset',
      'status',
      'aiMatch',
      'source',
    ]),
  };
}

function resolveGeminiHttpError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string } | undefined;
  const rawMessage =
    error instanceof Error ? error.message : 'Unexpected Gemini AI server error.';

  if (rawMessage.includes('GEMINI_API_KEY')) {
    return { status: 503, message: rawMessage };
  }
  if (errObj?.status === 429 || rawMessage.includes('429') || rawMessage.toLowerCase().includes('quota')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota exceeded. Please try again shortly.',
    };
  }
  if (errObj?.status === 400) {
    return { status: 400, message: rawMessage };
  }
  if (errObj?.status === 401 || errObj?.status === 403) {
    return {
      status: 502,
      message: 'Gemini API authentication failed. Check server-side GEMINI_API_KEY configuration.',
    };
  }
  return { status: 500, message: rawMessage };
}

async function startServer() {
  ensureFirebaseAdminInitialized();

  const app = express();
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'EstateFlow AI',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      model: getConfiguredModel(),
    });
  });

  app.post(
    '/api/ai/assist',
    requireFirebaseAuth,
    aiRateLimiter,
    async (req: AuthenticatedRequest, res: Response) => {
      try {
        const body = req.body as {
          mode?: unknown;
          prompt?: unknown;
          context?: unknown;
        };

        const rawMode = body.mode;
        if (typeof rawMode !== 'string' || !VALID_MODES.has(rawMode as AiMode)) {
          res.status(400).json({
            error:
              'Invalid mode. Expected one of: chat, qualify_lead, valuation_estimate, draft_listing.',
          });
          return;
        }
        const selectedMode = rawMode as AiMode;

        if (typeof body.prompt !== 'string' || !body.prompt.trim()) {
          res.status(400).json({ error: 'A non-empty prompt is required.' });
          return;
        }

        const prompt = body.prompt.trim();
        if (prompt.length > MAX_PROMPT_LENGTH) {
          res.status(400).json({
            error: `Prompt exceeds the maximum allowed length of ${MAX_PROMPT_LENGTH} characters.`,
          });
          return;
        }

        const safeContext = sanitizeContext(body.context);
        const ai = getAiClient();
        const model = getConfiguredModel();

        const systemInstructions: Record<AiMode, string> = {
          chat: `You are EstateFlow AI Co-Pilot, a concise real estate strategy assistant for a Karachi, Pakistan agency workspace (PKR Crore/Lakh, Sq Yards / Sq Ft). Base inventory and pipeline comments strictly on the provided workspace context JSON. If data is missing or empty, say so plainly. Never claim to have verified buyer funds or live external market registries.`,
          qualify_lead: `You are an AI buyer-qualification analyst for a Karachi real estate workspace. Analyze the buyer inquiry strictly against the provided workspace context JSON and aiIntentThreshold. IMPORTANT: Never claim buyer financing, liquidity, or funds are verified — always state that financing readiness is based solely on user-stated details and remains unverified. Only include matchedMlsIds that actually exist in the provided properties list.`,
          valuation_estimate: `You are EstateFlow AI Valuation Assistant (Estimate). Provide an illustrative estimate range strictly grounded in the provided workspace property records (Karachi, PKR, Sq Yards / Sq Ft). Always open with a clear disclaimer that this is an illustrative estimate and NOT an official appraisal or certified valuation. NEVER invent live market prices, projected cap rates, future returns, or fabricated comparable sales.`,
          draft_listing: `You are a concise real estate listing copywriter for Karachi properties. Draft a polished property overview, key highlights, and a short manual-send WhatsApp teaser strictly using the provided property specifications and workspace context. Do not invent unverified amenities, legal approvals, or guaranteed returns.`,
        };

        if (selectedMode === 'qualify_lead') {
          const response = await ai.models.generateContent({
            model,
            contents: `Workspace Context (Firestore Snapshot):\n${JSON.stringify(safeContext, null, 2)}\n\nLead / Inquiry to Qualify:\n${prompt}`,
            config: {
              systemInstruction: systemInstructions.qualify_lead,
              responseMimeType: 'application/json',
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  intentScore: {
                    type: Type.INTEGER,
                    description: 'Estimated qualification score from 0 to 100',
                  },
                  tier: {
                    type: Type.STRING,
                    description: 'e.g. Above Threshold, Near Threshold, Early Stage',
                  },
                  recommendedStatus: {
                    type: Type.STRING,
                    description: 'Qualified, Contacted, or New',
                  },
                  financingReadiness: {
                    type: Type.STRING,
                    description:
                      'Unverified assessment based strictly on stated inquiry details',
                  },
                  matchedMlsIds: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Matching MLS IDs present in the provided workspace context',
                  },
                  summary: {
                    type: Type.STRING,
                    description: 'Concise qualification rationale in 2-3 sentences',
                  },
                  nextAction: {
                    type: Type.STRING,
                    description: 'Practical next step for the broker',
                  },
                },
                required: [
                  'intentScore',
                  'tier',
                  'recommendedStatus',
                  'financingReadiness',
                  'matchedMlsIds',
                  'summary',
                  'nextAction',
                ],
              },
            },
          });

          const rawText = (response.text ?? '').trim();
          if (!rawText) {
            res.status(502).json({
              error: 'Gemini returned an empty response. Please try again.',
            });
            return;
          }

          let parsed: unknown;
          try {
            parsed = JSON.parse(rawText);
          } catch {
            res.status(502).json({
              error:
                'Gemini returned malformed JSON for lead qualification. Please retry.',
            });
            return;
          }

          res.json({
            mode: selectedMode,
            model,
            structured: parsed,
            text: rawText,
          });
          return;
        }

        const response = await ai.models.generateContent({
          model,
          contents: `Workspace Context (Firestore Snapshot):\n${JSON.stringify(safeContext, null, 2)}\n\nBroker Request:\n${prompt}`,
          config: {
            systemInstruction: systemInstructions[selectedMode],
          },
        });

        const replyText = (response.text ?? '').trim();
        if (!replyText) {
          res.status(502).json({
            error: 'Gemini returned an empty response. Please try again.',
          });
          return;
        }

        res.json({
          mode: selectedMode,
          model,
          text: replyText,
        });
      } catch (error) {
        const { status, message } = resolveGeminiHttpError(error);
        res.status(status).json({ error: message });
      }
    }
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distPath, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EstateFlow AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

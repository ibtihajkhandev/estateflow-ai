import type { IncomingMessage, ServerResponse } from 'http';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
  method?: string;
}

const MAX_PROMPT_LENGTH = 4000;
const MAX_CONTEXT_ITEMS = 40;
const MAX_BODY_BYTES = 512 * 1024;
const AI_RATE_LIMIT_MAX = 15;
const AI_RATE_LIMIT_WINDOW_MS = 60 * 1000;
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const aiRequestBuckets = new Map<string, { count: number; resetAt: number }>();
let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

type AiMode = 'chat' | 'qualify_lead' | 'valuation_estimate' | 'draft_listing';

const VALID_MODES = new Set<AiMode>([
  'chat',
  'qualify_lead',
  'valuation_estimate',
  'draft_listing',
]);

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  if (res.writableEnded) return;
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw new Error('Request payload too large (max 512 KB).');
    }
    chunks.push(buf);
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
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
  const envId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.VITE_FIREBASE_PROJECT_ID?.trim();
  if (envId && isValidProjectId(envId)) {
    return envId;
  }

  const configPath = path.resolve(process.cwd(), 'firebase-config.json');
  if (fs.existsSync(configPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
        projectId?: string;
      };
      if (parsed.projectId && isValidProjectId(parsed.projectId.trim())) {
        return parsed.projectId.trim();
      }
    } catch {
      // Ignore read errors and fall through
    }
  }
  return undefined;
}

function base64UrlDecode(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    '='
  );
  return Buffer.from(padded, 'base64');
}

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }

  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Unable to fetch Google public certificates for token verification.');
  }

  const certs = (await resp.json()) as Record<string, string>;
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = {
    certs,
    expiresAt: Date.now() + Math.max(60, maxAgeSec) * 1000,
  };
  return certs;
}

/**
 * Verifies a Firebase Auth ID token using Google's public X.509 certificates
 * and Node's built-in crypto module (avoids jwks-rsa/jose ESM incompatibilities).
 */
async function verifyFirebaseIdToken(
  token: string,
  projectId: string
): Promise<{ uid: string; email?: string }> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed JWT');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf-8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw new Error('Invalid token header');
  }

  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf-8')) as {
    iss?: string;
    aud?: string;
    exp?: number;
    iat?: number;
    sub?: string;
    email?: string;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;

  if (payload.aud !== projectId) {
    throw new Error('Token audience mismatch');
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error('Token issuer mismatch');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Token expired');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Token issued-at invalid');
  }
  if (typeof payload.sub !== 'string' || !payload.sub.trim() || payload.sub.length > 128) {
    throw new Error('Token subject invalid');
  }

  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown token signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = base64UrlDecode(signatureB64);
  if (!verifier.verify(cert, signature)) {
    throw new Error('Invalid token signature');
  }

  return { uid: payload.sub, email: payload.email };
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
  if (
    errObj?.status === 429 ||
    rawMessage.includes('429') ||
    rawMessage.toLowerCase().includes('quota')
  ) {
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
      message:
        'Gemini API authentication failed. Check server-side GEMINI_API_KEY configuration.',
    };
  }
  return { status: 500, message: rawMessage };
}

function checkRateLimit(uid: string): number | null {
  const now = Date.now();
  if (aiRequestBuckets.size > 500) {
    for (const [k, v] of aiRequestBuckets.entries()) {
      if (now >= v.resetAt) aiRequestBuckets.delete(k);
    }
  }
  const bucket = aiRequestBuckets.get(uid);
  if (!bucket || now >= bucket.resetAt) {
    aiRequestBuckets.set(uid, { count: 1, resetAt: now + AI_RATE_LIMIT_WINDOW_MS });
    return null;
  }
  if (bucket.count >= AI_RATE_LIMIT_MAX) {
    return Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  }
  bucket.count += 1;
  return null;
}

export default async function handler(
  req: VercelRequest,
  res: ServerResponse
): Promise<void> {
  try {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed. Use POST.' });
      return;
    }

    const authHeader = req.headers.authorization;
    if (
      !authHeader ||
      typeof authHeader !== 'string' ||
      !authHeader.startsWith('Bearer ')
    ) {
      sendJson(res, 401, {
        error: 'Authentication required. Missing Bearer token.',
      });
      return;
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      sendJson(res, 401, {
        error: 'Authentication required. Empty Bearer token.',
      });
      return;
    }

    const projectId = getFirebaseProjectId();
    if (!projectId) {
      sendJson(res, 503, {
        error:
          'Firebase project ID is not configured on the server. Set FIREBASE_PROJECT_ID or VITE_FIREBASE_PROJECT_ID in Vercel Environment Variables.',
      });
      return;
    }

    let uid: string;
    try {
      const decoded = await verifyFirebaseIdToken(token, projectId);
      uid = decoded.uid;
    } catch {
      sendJson(res, 401, {
        error: 'Invalid or expired authentication session. Please sign in again.',
      });
      return;
    }

    const retryAfter = checkRateLimit(uid);
    if (retryAfter !== null) {
      res.setHeader('Retry-After', String(retryAfter));
      sendJson(res, 429, {
        error: `Rate limit exceeded. Please wait ${retryAfter}s before sending another AI request.`,
      });
      return;
    }

    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON request body.';
      sendJson(res, msg.includes('too large') ? 413 : 400, { error: msg });
      return;
    }
    const rawMode = body.mode;
    if (typeof rawMode !== 'string' || !VALID_MODES.has(rawMode as AiMode)) {
      sendJson(res, 400, {
        error:
          'Invalid mode. Expected one of: chat, qualify_lead, valuation_estimate, draft_listing.',
      });
      return;
    }
    const selectedMode = rawMode as AiMode;

    if (typeof body.prompt !== 'string' || !body.prompt.trim()) {
      sendJson(res, 400, { error: 'A non-empty prompt is required.' });
      return;
    }

    const prompt = body.prompt.trim();
    if (prompt.length > MAX_PROMPT_LENGTH) {
      sendJson(res, 400, {
        error: `Prompt exceeds the maximum allowed length of ${MAX_PROMPT_LENGTH} characters.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      sendJson(res, 503, {
        error:
          'GEMINI_API_KEY is not configured on Vercel. Add it in Project Settings → Environment Variables and redeploy.',
      });
      return;
    }

    const { GoogleGenAI, Type } = await import('@google/genai');
    const ai = new GoogleGenAI({ apiKey });
    const model = getConfiguredModel();
    const safeContext = sanitizeContext(body.context);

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
        sendJson(res, 502, {
          error: 'Gemini returned an empty response. Please try again.',
        });
        return;
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        sendJson(res, 502, {
          error: 'Gemini returned malformed JSON for lead qualification. Please retry.',
        });
        return;
      }

      sendJson(res, 200, {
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
      sendJson(res, 502, {
        error: 'Gemini returned an empty response. Please try again.',
      });
      return;
    }

    sendJson(res, 200, {
      mode: selectedMode,
      model,
      text: replyText,
    });
  } catch (error) {
    const { status, message } = resolveGeminiHttpError(error);
    sendJson(res, status, { error: message });
  }
}

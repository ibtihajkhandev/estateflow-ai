# EstateFlow AI

**AI-powered Real Estate Lead Management & Portfolio Dashboard** designed around the Karachi, Pakistan market (PKR Crore, Sq Yards / Sq Ft).

> **Project Status:** Portfolio MVP / Demonstration Project. This repository is a personal full-stack AI engineering showcase—not a production client deployment or live real-estate marketplace.

---

## Demo & Screenshots

### Overview Dashboard

![EstateFlow AI Overview Dashboard](.<img width="1353" height="684" alt="Screenshot 2026-12-25 203921" src="https://github.com/user-attachments/assets/71c5a074-ac59-4f24-92d2-103f76862792" />
)

### App Walkthrough Video

[Watch the EstateFlow AI Walkthrough Video (MP4)](./docs/media/demo-walkthrough.mp4)

> Covers Overview KPIs, Properties Portfolio (status update drawer), Leads CRM, 4-mode Gemini AI Assistant, Analytics, Settings, and Notifications.

<!-- Optional additional screenshots you can add later:
- docs/media/properties.png
- docs/media/leads-crm.png
- docs/media/ai-assistant.png
- docs/media/analytics.png
-->

---

## Features

- **Firebase Authentication**
  - Supports **Google Sign-In**, **Email/Password Sign-In**, and **Email/Password Registration**.
  - Persistent sessions, loading states, logout handling, friendly error messages, and protected dashboard access.
- **Property Portfolio (Cloud Firestore + Firebase Storage)**
  - Full CRUD for property listings (`Active`, `Pending Offer`, `Under Offer`, `Sold`).
  - Search and filter controls.
  - Image uploads to Firebase Storage (`image/*`, max 5 MB) with preview before saving.
  - Optional manual **Load Sample Karachi Data** button (never auto-inserted).
- **Leads CRM (Cloud Firestore)**
  - Create, edit, search, filter, update stage (`New`, `Contacted`, `Qualified`, `Closed`), and delete buyer leads.
  - **Follow-up reminder dates** (`followUpDate`) with inline date picker, overdue/due-today badges in Table and Pipeline views, and a dedicated **Overdue** filter tab.
  - Timestamped lead notes (`WhatsApp`, `Phone`, `AI`, `Viewing`) stored per lead (capped at 50 notes).
  - Activity events recorded automatically in the `activities` collection.
- **Overview, Live Alerts & Analytics**
  - KPI cards with non-wrapping PKR figures and overdue follow-up indicator.
  - Interactive **6 Weeks / 6 Months** lead creation trend chart (full-column hover crosshair & dynamic tooltip) and **Lead Status Mix** donut chart with live segment center readout.
  - **Live Notifications** generated from overdue/due-today follow-ups, high-intent unconverted leads, and recent Firestore activity events (read state persisted locally per user).
  - Karachi location breakdown, lead source distribution, and pipeline stage summary—all calculated directly from live Firestore records.
- **Workspace Settings & Export**
  - Per-user settings persisted in `settings/{uid}` (agency profile and AI qualification threshold).
  - Live AI configuration status fetched from `GET /api/health` (no API key input in the browser).
  - CSV (formula-escaped) and print-friendly report export modal.

---

## Four Gemini AI Workflows

All AI actions are executed server-side via `POST /api/ai/assist` using the `@google/genai` SDK (default model: `gemini-3.8-flash`, configurable via `GEMINI_MODEL`). Assistant responses include one-click **Copy** buttons and direct Firestore save actions where applicable:

1. **Strategy Co-Pilot (`chat`)** — Summarizes your current portfolio and leads, suggests lead-to-listing matches, and highlights pipeline priorities.
2. **Lead Qualification (`qualify_lead`)** — Returns structured JSON (`intentScore`, `tier`, `recommendedStatus`, `financingReadiness`, `matchedMlsIds`, `summary`, `nextAction`) with **one-click Save to Lead** (updates `aiMatch`, optional pipeline stage, and logs an AI note to Firestore). Financing notes are explicitly treated as **unverified** and based solely on user-stated details.
3. **AI Valuation Assistant (Estimate) (`valuation_estimate`)** — Provides an **illustrative asking-price range** grounded only in the saved property records supplied in context (not an official appraisal or live market valuation).
4. **Listing Copywriter (`draft_listing`)** — Generates concise brochure overview copy and a short manual-send WhatsApp teaser with **one-click Apply to Description** to update the selected Firestore property.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React |
| Backend | Express.js (`server.ts`) & Vercel Serverless Functions (`api/`) |
| AI | Google Gemini API (`@google/genai`, default `gemini-3.8-flash`) |
| Auth & Database | Firebase Authentication, Cloud Firestore, Firebase Storage |
| Auth Verification | `firebase-admin` (`server.ts`) & Node `crypto` RS256 + Google X.509 certs (`api/ai/assist.ts`) |

---

## Architecture Overview

```mermaid
flowchart TB
    subgraph Client["Frontend — React 19 + TypeScript + Vite"]
        UI["Dashboard UI\nOverview · Properties · Leads CRM\nAI Assistant · Analytics · Settings"]
        AuthCtx["AuthContext\n(Google & Email/Password)"]
        FbClient["Firebase Client SDK\n(properties · leads · activities · settings)"]
    end

    subgraph Firebase["Firebase Services (Spark Plan Compatible)"]
        FbAuth["Firebase Authentication\n(ID Tokens)"]
        Firestore["Cloud Firestore\nOwner-scoped Security Rules\n(ownerId == request.auth.uid)"]
        Storage["Firebase Storage\nproperties/{uid}/**\n(image/*, < 5 MB)"]
    end

    subgraph Backend["Backend — Express.js (server.ts)"]
        Health["GET /api/health\nStatus & Active Model"]
        Verify["Firebase Admin Middleware\nverifyIdToken()"]
        Limiter["Rate Limiter\n15 req / 60s per UID"]
        Sanitize["Input Validation &\nContext Sanitizer (max 40)"]
        AiRoute["POST /api/ai/assist\n(4 AI Modes)"]
    end

    Gemini["Google Gemini API\n@google/genai\n(gemini-3.8-flash)"]

    UI --> AuthCtx
    AuthCtx <--> FbAuth
    UI <--> FbClient
    FbClient <--> Firestore
    FbClient <--> Storage
    UI -->|"GET /api/health"| Health
    UI -->|"POST + Bearer ID Token\n+ Sanitized Workspace Snapshot"| Verify
    Verify --> Limiter --> Sanitize --> AiRoute
    AiRoute <-->|"GEMINI_API_KEY\n(server-side only)"| Gemini
```

### AI Request Sequence

```mermaid
sequenceDiagram
    actor User
    participant App as React Frontend
    participant Auth as Firebase Auth
    participant API as Express Server
    participant Gemini as Google Gemini API
    participant DB as Cloud Firestore

    User->>App: Run prompt (Chat / Qualify / Estimate / Copywriter)
    App->>Auth: getIdToken()
    Auth-->>App: Firebase ID Token
    App->>API: POST /api/ai/assist (Bearer Token + prompt + compact context)
    API->>API: verifyIdToken() via firebase-admin
    API->>API: Enforce rate limit (15/min) & sanitize payload
    API->>Gemini: generateContent(model, systemInstruction, context)
    Gemini-->>API: Text or Structured JSON response
    API-->>App: Validated response (+ model metadata)
    App->>DB: Save activity log to activities collection
    App-->>User: Render AI response
```

> **Important:** The Express backend does **not** independently query Firestore. It receives a compact, sanitized snapshot of the authenticated user's current `properties` and `leads` in the request body from the frontend.

---

## Project Folder Structure

```text
├── api/
│   ├── ai/assist.ts                # Vercel serverless Gemini AI endpoint (Node crypto ID token verification)
│   └── health.ts                   # Vercel serverless AI health check endpoint
├── docs/
│   └── media/
│       ├── overview.png            # Overview dashboard screenshot
│       └── demo-walkthrough.mp4    # Full app walkthrough video
├── server.ts                       # Local Express server, auth middleware, rate limiter, Gemini API endpoint
├── vercel.json                     # Vercel API & SPA rewrite rules
├── firestore.rules                 # Owner-scoped Cloud Firestore security rules (incl. optional followUpDate)
├── storage.rules                   # Owner-scoped Firebase Storage rules (image/*, < 5 MB)
├── firebase-blueprint.json         # Firestore schema reference
├── .env.example                    # Environment variable template (placeholders only)
├── package.json                    # Scripts and dependencies
├── src/
│   ├── App.tsx                     # Application shell, live alerts, and Firestore subscriptions
│   ├── types.ts                    # Shared TypeScript types
│   ├── utils/followUp.ts           # Follow-up reminder status and overdue calculation helper
│   ├── context/AuthContext.tsx     # Firebase Auth provider & ID token helper
│   ├── data/mockData.ts            # Optional sample Karachi data & default settings
│   ├── services/firebase/          # Firebase init, errors, properties, leads, activities, settings, storage
│   └── components/
│       ├── AuthScreen.tsx          # Google & Email/Password sign-in / registration
│       ├── Header.tsx              # Global search, live Firestore alerts dropdown, profile menu
│       ├── OverviewView.tsx        # KPIs, interactive trend chart, donut readout, recent records
│       ├── PropertiesView.tsx      # Property portfolio management & filters
│       ├── LeadsCrmView.tsx        # Buyer CRM pipeline, follow-up badges & Overdue filter
│       ├── AiAssistantView.tsx     # 4-mode Gemini AI assistant with one-click Firestore save & copy
│       ├── AnalyticsView.tsx       # Location, source & pipeline analytics
│       ├── SettingsView.tsx        # Agency preferences & AI provider status
│       └── Modals.tsx              # Add/Edit forms, drawers, follow-up picker, export (CSV-safe), help
```

---

## Firebase Authentication Setup

Firebase's free **Spark plan** supports both **Google Sign-In** and **Email/Password** authentication providers.

1. Open the [Firebase Console](https://console.firebase.google.com/) and select your project.
2. Navigate to **Build → Authentication → Sign-in method**.
3. Enable **Google** (and configure your support email).
4. Enable **Email/Password** if you want email registration and sign-in enabled.
5. Under **Authentication → Settings → Authorized domains**, ensure your local (`localhost`) and deployed domains are listed.

> **Note:** If Email/Password is disabled in your Firebase project, the app displays a clear message and users can still authenticate with **Continue with Google**.

---

## Firestore & Storage Configuration

1. Enable **Cloud Firestore** and **Firebase Storage** in your Firebase project.
2. Deploy the included security rules via the Firebase Console or Firebase CLI:

```bash
firebase deploy --only firestore:rules,storage
```

Security rules enforce:
- Per-user ownership (`ownerId == request.auth.uid`) across `properties`, `leads`, `activities`, and `settings/{userId}`.
- Field-type validation, size limits, immutable `ownerId` / `createdAt`, and server timestamps.
- Storage uploads restricted to `properties/{userId}/**`, `image/*` content types, and `< 5 MB`.
- Default-deny fallback for unmatched paths.

---

## Gemini API Configuration

1. Create a Gemini API key in Google's developer console.
2. Set `GEMINI_API_KEY` on the server environment (in `.env` locally, or in your hosting platform's environment variable settings).
3. Optionally set `GEMINI_MODEL` (defaults to `gemini-3.8-flash`).

Never expose `GEMINI_API_KEY` with a `VITE_` prefix or commit it to Git.

---

## Local Installation & Scripts

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template
cp .env.example .env

# 3. Fill in GEMINI_API_KEY (and optional Firebase overrides) in .env

# 4. Run development server (Express + Vite middleware on http://localhost:3000)
npm run dev
```

Available scripts:

| Script | Command | Description |
| --- | --- | --- |
| `npm run dev` | `tsx server.ts` | Start local development server on port 3000 |
| `npm run build` | `vite build` | Build production frontend bundle to `dist/` |
| `npm run start` | `tsx server.ts` | Run Express server (set `NODE_ENV=production` to serve `dist/`) |
| `npm run typecheck` | `tsc --noEmit` | Run TypeScript type checking |
| `npm run preview` | `vite preview` | Preview built frontend bundle |
| `npm run clean` | `rm -rf dist server.js` | Remove build outputs |

---

## Environment Variables

| Variable | Required | Scope | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | Yes (for AI) | Server | Google Gemini API key |
| `GEMINI_MODEL` | No | Server | Model override (default: `gemini-3.8-flash`) |
| `PORT` | No | Server | Server port (default: `3000`) |
| `APP_URL` | No | Server | Public app URL reference |
| `VITE_FIREBASE_*` | No | Client | Optional overrides for Firebase client config |

---

## API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns `{ status, service, aiConfigured, model }` |
| `POST` | `/api/ai/assist` | Firebase Bearer Token | Runs `chat`, `qualify_lead`, `valuation_estimate`, or `draft_listing` via Gemini (rate-limited: 15 req/min per user) |

---

## Security Considerations

- **Server-only AI key:** `GEMINI_API_KEY` is never exposed to the browser or client bundle.
- **ID Token Verification:** Protected AI requests verify the Firebase ID token signature, issuer, audience, and expiration using `firebase-admin`.
- **Rate Limiting:** In-memory per-user/IP rate limiter (`15 requests / 60s`) on `POST /api/ai/assist` returns HTTP `429` with `Retry-After`.
- **Input & Context Sanitization:** Request bodies are capped at 512 KB, prompt length at 4,000 characters, and `properties` / `leads` context arrays at 40 records each. Image URLs are restricted to `http:` / `https:` schemes, and exported CSV cells neutralize spreadsheet formula prefixes.
- **Secret Hygiene:** `.gitignore` excludes `.env*` (except `.env.example`), service-account JSONs, private keys (`*.pem`), logs, and build outputs.

> Note: `firebase-config.json` contains **public Firebase client configuration** only (not server secrets or Admin SDK credentials). Real data security is enforced by Firebase Authentication and the deployed Firestore/Storage security rules.

---

## Known Limitations

- In-memory rate limiting resets on server restart/cold start and is scoped to a single server instance.
- Property valuation estimates are illustrative summaries of saved catalog records—not official appraisals or live market comparables.
- Automated WhatsApp messaging and automated calendar viewing bookings are not implemented.
- Email/Password authentication depends on enabling that provider in Firebase Console.

---

## Future Improvements

- Persistent distributed rate limiting (e.g., Redis/Upstash) for multi-instance deployments.
- Role-based multi-user agency workspaces and team invites.
- Automated unit and integration test suite.

---

## Disclaimer

EstateFlow AI is a **portfolio MVP and demonstration project**. All sample listings, buyer records, and AI-generated outputs are for demonstration and learning purposes only. No real client data, live market pricing feeds, verified buyer financing checks, or automated messaging integrations are included.

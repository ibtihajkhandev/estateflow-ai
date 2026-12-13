# EstateFlow AI

**AI-powered Real Estate Lead Management & Portfolio Dashboard** designed around the Karachi, Pakistan market (PKR Crore, Sq Yards / Sq Ft).

> **Project Status:** Portfolio MVP / Demonstration Project. This repository is a personal full-stack AI engineering showcase—not a production client deployment or live real-estate marketplace.

---

## Screenshots

_Manual screenshots will be added here after final walkthrough captures._

- **Sign-In Screen:** `<!-- Add screenshot: docs/screenshots/auth.png -->`
- **Overview Dashboard:** `<!-- Add screenshot: docs/screenshots/overview.png -->`
- **Properties Portfolio:** `<!-- Add screenshot: docs/screenshots/properties.png -->`
- **Leads CRM:** `<!-- Add screenshot: docs/screenshots/leads-crm.png -->`
- **AI Assistant:** `<!-- Add screenshot: docs/screenshots/ai-assistant.png -->`
- **Analytics & Settings:** `<!-- Add screenshot: docs/screenshots/analytics.png -->`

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
  - Timestamped lead notes (`WhatsApp`, `Phone`, `Viewing`) stored per lead (capped at 50 notes).
  - Activity events recorded automatically in the `activities` collection.
- **Overview & Analytics**
  - KPI cards, **6 Weeks / 6 Months** lead creation trend chart, Lead Status Mix donut chart, Karachi location breakdown, lead source distribution, and pipeline stage summary—all calculated directly from live Firestore records.
- **Workspace Settings & Export**
  - Per-user settings persisted in `settings/{uid}` (agency profile and AI qualification threshold).
  - Live AI configuration status fetched from `GET /api/health` (no API key input in the browser).
  - CSV and print-friendly report export modal.

---

## Four Gemini AI Workflows

All AI actions are executed server-side via `POST /api/ai/assist` using the `@google/genai` SDK (default model: `gemini-3.8-flash`, configurable via `GEMINI_MODEL`).

1. **Strategy Co-Pilot (`chat`)** — Summarizes your current portfolio and leads, suggests lead-to-listing matches, and highlights pipeline priorities.
2. **Lead Qualification (`qualify_lead`)** — Returns structured JSON (`intentScore`, `tier`, `recommendedStatus`, `financingReadiness`, `matchedMlsIds`, `summary`, `nextAction`). Financing notes are explicitly treated as **unverified** and based solely on user-stated details.
3. **AI Valuation Assistant (Estimate) (`valuation_estimate`)** — Provides an **illustrative asking-price range** grounded only in the saved property records supplied in context (not an official appraisal or live market valuation).
4. **Listing Copywriter (`draft_listing`)** — Generates concise brochure overview copy and a short manual-send WhatsApp teaser from your property specifications.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS v4, Lucide React |
| Backend | Express.js, TypeScript (`tsx`) |
| AI | Google Gemini API (`@google/genai`, default `gemini-3.8-flash`) |
| Auth & Database | Firebase Authentication, Cloud Firestore, Firebase Storage |
| Auth Verification | `firebase-admin` ID token verification (`verifyIdToken`) |

---

## Architecture Overview

1. **Client (React SPA):** Authenticates users with Firebase Auth, subscribes directly to user-scoped Firestore collections (`properties`, `leads`, `activities`, `settings`), and uploads property images to Firebase Storage.
2. **Backend (Express API):** Serves the frontend (Vite middleware in dev, static `dist/` in production) and exposes `/api/health` and `/api/ai/assist`.
3. **AI Request Flow:**
   - The frontend attaches the authenticated user's Firebase ID token in `Authorization: Bearer <token>` and sends a compact, sanitized snapshot of the user's current Firestore `properties` and `leads` in the request body.
   - The Express backend does **not** independently query Firestore. It verifies the ID token with `firebase-admin`, enforces rate limiting, validates/caps the prompt and context, calls Gemini with the server-side `GEMINI_API_KEY`, and returns the response.

---

## Project Folder Structure

```text
├── server.ts                       # Express server, auth middleware, rate limiter, Gemini API endpoint
├── firestore.rules                 # Owner-scoped Cloud Firestore security rules
├── storage.rules                   # Owner-scoped Firebase Storage rules (image/*, < 5 MB)
├── firebase-blueprint.json         # Firestore schema reference
├── .env.example                    # Environment variable template (placeholders only)
├── package.json                    # Scripts and dependencies
├── src/
│   ├── App.tsx                     # Application shell and Firestore subscriptions
│   ├── types.ts                    # Shared TypeScript types
│   ├── context/AuthContext.tsx     # Firebase Auth provider & ID token helper
│   ├── data/mockData.ts            # Optional sample Karachi data & default settings
│   ├── services/firebase/          # Firebase init, errors, properties, leads, activities, settings, storage
│   └── components/
│       ├── AuthScreen.tsx          # Google & Email/Password sign-in / registration
│       ├── OverviewView.tsx        # KPIs, trend chart, status mix, recent records
│       ├── PropertiesView.tsx      # Property portfolio management & filters
│       ├── LeadsCrmView.tsx        # Buyer CRM pipeline & actions
│       ├── AiAssistantView.tsx     # 4-mode Gemini AI assistant UI
│       ├── AnalyticsView.tsx       # Location, source & pipeline analytics
│       ├── SettingsView.tsx        # Agency preferences & AI provider status
│       └── Modals.tsx              # Add/Edit forms, drawers, delete confirmations, export, help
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
- **Input & Context Sanitization:** Prompt length is capped at 4,000 characters; `properties` and `leads` context arrays are sanitized and capped at 40 records each.
- **Secret Hygiene:** `.gitignore` excludes `.env*` (except `.env.example`), service-account JSONs, private keys (`*.pem`), logs, and build outputs.

> Note: `firebase-applet-config.json` contains **public Firebase client configuration** only (not server secrets or Admin SDK credentials). Real data security is enforced by Firebase Authentication and the deployed Firestore/Storage security rules.

---

## Known Limitations

- In-memory rate limiting resets on server restart and is scoped to a single server instance.
- Property valuation estimates are illustrative summaries of saved catalog records—not official appraisals or live market comparables.
- Automated WhatsApp messaging and automated calendar viewing bookings are not implemented.
- Email/Password authentication depends on enabling that provider in Firebase Console.

---

## Future Improvements

- Persistent distributed rate limiting (e.g., Redis/Upstash) for multi-instance deployments.
- One-click save of Gemini `qualify_lead` results directly into Firestore lead documents.
- Role-based multi-user agency workspaces and team invites.
- Automated unit and integration test suite.

---

## Disclaimer

EstateFlow AI is a **portfolio MVP and demonstration project**. All sample listings, buyer records, and AI-generated outputs are for demonstration and learning purposes only. No real client data, live market pricing feeds, verified buyer financing checks, or automated messaging integrations are included.

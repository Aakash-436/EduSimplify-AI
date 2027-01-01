# EduSimplify AI

**Learn Smarter. Understand Better.**

**Live demo:** [edusimplifyai-iota.vercel.app](https://edusimplifyai-iota.vercel.app/) — demo access code required for live AI features; available from the project owner.

**Project demonstration video:** [Watch the 2:56 demo on Google Drive](https://drive.google.com/file/d/1GxB1s_PrX9rlNlwWuwwtZtVJm3ii1Bp2/view?usp=sharing).

An IBM AICTE internship web application built with React 19, TypeScript, Vite, Tailwind CSS v4, Framer Motion, Lucide icons, React Markdown + GFM, and KaTeX, powered directly by a live **IBM watsonx Orchestrate** AI agent secured with RS256 JWT authentication.

> No replacement AI providers, mock AI responses, fabricated statistics, or hardcoded secrets are used. Every prompt dispatches directly to the live IBM watsonx Orchestrate agent via `instance.send()`.

---

## Features (7 Sections)

1. **Home Dashboard** — Real-time IBM connection status, deduplicated session `Sent`/`Replies`, real metrics (`Completed Sessions`, `Quizzes Completed`, `Quiz Accuracy`, `Saved Notes`), quick-action prompt cards, **Recent Learning Activity**, and **Saved Notes** shortcuts. (Technical JWT expiry lives cleanly in **Settings → Diagnostics**.)
2. **AI Tutor Workspace** — Integrated docked/expandable IBM chat panel (`layout.form = 'custom'`, `showOrchestrateHeader = false`, persistent `#wxo-root`), inline **Beginner / Intermediate / Advanced** & **English / Tamil / Tanglish** controls, quick follow-up suggestions, and persistent **Conversation History** rendered with Markdown, GFM tables, copyable code blocks, and KaTeX math — plus Copy, Regenerate, and Save Note actions.
3. **PDF Simplifier** — Streamlined drag-and-drop validator (PDF/DOCX/TXT/MD, rejects empty/unsupported/>20 MB files) that forwards to IBM's file input when accessible in open shadow DOM or guides you cleanly to the docked chat's upload icon (`↑̄`). Generates summaries, key takeaways, glossaries, beginner walkthroughs, and exam Q&A with document/page citations when supported by source evidence.
4. **Interactive Practice Quiz** — Topic input + **1–10 MCQ selector**, difficulty/language controls, and a strict JSON/Markdown quiz validator (`src/lib/quizParser.ts`). Students answer A–D questions before revealing solutions, get real **scores, accuracy %, explanations**, **Retry Incorrect**, and automatic dashboard tracking. Includes a **Paste from Chat** fallback.
5. **Revision Notes Studio** — Generates structured notes with headings, tables, formulas (KaTeX), and definitions across **8 formats** (`Summary`, `Bullet Points`, `Key Definitions`, `Exam Cheat Sheet`, **`2-Mark Answer`**, **`5-Mark Answer`**, **`13-Mark Answer`**, **`16-Mark Answer`**). Supports **Save, Search, Copy, `.md` download**, and **crisp vector PDF export** (preserving Tamil Unicode via `Noto Sans Tamil`, tables, and KaTeX formulas).
6. **About Project** — IBM AICTE internship overview, system architecture flow, tech stack, verified live SDK capabilities, and security hygiene summary.
7. **Settings & Diagnostics** — Persisted learning preferences (`localStorage`), Light/Dark theme switcher (with reload notice when syncing IBM's embedded widget theme mid-session), **Restart IBM Thread** (`instance.restartConversation()`), **Clear Local History**, fallback IBM Orchestrate Console link, and **IBM Authentication & SDK Diagnostics** (JWT expiry, proactive refresh status, deduplicated counts, observed `receive` payload shape, and lifecycle events).

---

## Architecture

```text
React 19 + TypeScript + Vite (#root)        ┌── GET /api/wxo-token ──┐
  + Persistent Docked #wxo-root      ──────►│  Vite Dev Proxy (/api) │
  (StrictMode-safe singleton, custom        └───────────┬────────────┘
   layout, proactive JWT refresh,                       ▼
   flow-notice & messageId dedup)           Node.js RS256 JWT Server
                                            (server/wxoTokenServer.mjs)
                                            Signs JWT with secrets/private.pem
                                                        │
                                                        ▼
                                            IBM watsonx Orchestrate (au-syd)
                                            Verifies JWT via uploaded public.pem
                                            Serves live EduSimplify AI agent & PDF chat
```

---

## Prerequisites

- **Node.js** 18+ (verified on Node `v24.21.0`)
- **npm** 9+
- An **IBM watsonx Orchestrate** instance with a deployed agent and Embed Security keys configured.

---

## Quick Start

### 1. Install dependencies
```bash
npm install
```

### 2. Generate an RSA 2048 key pair (first time only)
```bash
npm run generate-keys
```
This creates:
- `secrets/private.pem` — **Server-only** PKCS#8 private key (gitignored, never exposed to the browser)
- `secrets/public.pem` — SPKI public key to upload to IBM watsonx Orchestrate

### 3. Configure IBM watsonx Orchestrate Embed Security
1. Open your IBM watsonx Orchestrate instance (`https://au-syd.watson-orchestrate.cloud.ibm.com`).
2. Navigate to **Administration → Settings → Embed Security**.
3. Turn **Security** **On**, save both your client `secrets/public.pem` and the IBM-provided public key, and click **Save**.
4. Ensure **Behavior → Chat with documents** is enabled on your agent to keep native PDF/file upload active in the embedded chat input bar.

### 4. Configure environment variables (required)
For safety, this repository contains placeholder IBM embed identifiers. Copy `.env.example` to `.env.local` and replace the placeholder values with your own IBM watsonx Orchestrate embed configuration. The original live deployment used GPT-OSS 120B (RHAI on IBM Cloud), verified in Agent Builder live version 0.2.0. New deployments may choose any available compatible model.

```bash
cp .env.example .env.local
```

> **Security rule:** Never prefix private keys, API keys, or secrets with `VITE_`. Only public embed identifiers belong in frontend config.

### 5. Run locally
Run **both** the RS256 JWT token server (`127.0.0.1:8787`) and the Vite dev server (`localhost:5173`) together:

```bash
npm run dev:all
```

Or in two separate terminals:
```bash
# Terminal 1 — RS256 JWT token backend
npm run token-server

# Terminal 2 — Vite React frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev:all` | Starts both the RS256 token server and Vite dev server |
| `npm run dev` | Starts Vite dev server on port `5173` (with `/api` proxy to `127.0.0.1:8787`) |
| `npm run token-server` | Starts the zero-dependency Node.js RS256 JWT server (`GET /api/wxo-token`, `GET /api/health`) |
| `npm run generate-keys` | Generates `secrets/private.pem` and `secrets/public.pem` (refuses to overwrite existing keys) |
| `npm run typecheck` | Runs `tsc -b --noEmit` |
| `npm run build` | Type-checks and builds production bundle into `dist/` |
| `npm run preview` | Previews the production build locally |

---

## Security & Known IBM SDK Limitations

- **Git & bundle hygiene:** `.gitignore` excludes `secrets/`, `*.pem`, `*.key`, `.env.local`, `.env.*.local`, `node_modules`, and `dist`. Raw JWTs are never logged or rendered.
- **Proactive JWT refresh:** Concurrent `/api/wxo-token` calls are deduplicated and refreshed 2 minutes before expiry via `instance.updateAuthToken()`, plus reactive `authTokenNeeded` handling with loop protection.
- **Quiz spoiler shield:** During quiz generation and active unsubmitted quizzes, the app automatically minimizes `#wxo-root` and blocks accidental reopening (offering **Continue Quiz** / **Abandon Quiz & Open Chat** confirmation) without brittle shadow-DOM edits. Leaving `Practice Quiz` or submitting unlocks chat immediately.
- **Theme sync limitation:** IBM's embedded widget applies `style.theme` (`light`/`dark`) at initialization and does not expose a runtime `updateTheme()` API; toggling themes mid-session updates the EduSimplify AI app immediately and displays a subtle notice to reload to sync the embedded chat frame.
- **Native PDF binding and missing-metadata fallback:** Attach files directly via IBM's native upload control and send from the chat bar. **Open PDF Chat** or a validated file arms a one-shot, five-minute PDF routing intent (`route=pdf-intent`) to handle native SDK sends with `len=0`, missing message IDs and attachment hints. The intent is consumed once and cleared on cancellation, unrelated navigation or app sends, expiry, and thread restart. `doc=true` is reserved for observed SDK evidence; intent-only results are visibly labeled as not SDK-verified. A user-confirmed recent IBM reply can also be promoted to the PDF result without claiming SDK provenance or double-counting sessions. IBM's summarization flow may omit exact synthetic markers.
- **Model metadata visibility:** IBM's agent details endpoint (`GET /v3/orchestrate/agents/:id`) returns `agent_style: "react_intrinsic"` and `chat_with_docs: { enabled: true }` without exposing the underlying foundation model ID (e.g., Granite); model selection stays managed in IBM watsonx Orchestrate Agent Builder.
- **Flow notices & streaming safety:** IBM Orchestrate emits a 119-char `"A new flow has started..."` notice before flow replies; `src/lib/wxoEventParser.ts` filters these notices, reads `msg.messageId` and `msg.is_message_streaming_in_progress`, extracts real `conversational_search` text, correlates `parentMessageId` / `step_history`, and uses an 8-second streaming settle fallback so UI status never stays stuck on `Composing reply…`.
- **Bundle splitting:** All non-home sections plus `react-markdown`/`remark-gfm`/`remark-math`/`rehype-katex`/`katex` are lazy-loaded via `React.lazy` and Rolldown `manualChunks` (`index.js` ~`270 kB` / `84 kB` gzipped).

---

## Troubleshooting

- **`Could not fetch signed JWT from local backend`** — Ensure `npm run token-server` (or `npm run dev:all`) is running and `secrets/private.pem` exists.
- **`401: Embed security is turned on but security keys are not configured`** — Confirm both `secrets/public.pem` and the IBM-provided public key are saved under **Administration → Settings → Embed Security** on the matching instance ID.
- **PDF upload icon missing in chat bar** — Verify **Behavior → Chat with documents** is toggled **On** in your IBM agent builder.


## QA status (31 December 2026)

- Regression suite: 8/8 passing (independently rerun on the sanitized release); typecheck and production build passed in the local project.
- Live verification: English tutor, native PDF upload, Tamil reply, Tanglish quiz, spoiler shield, retry scoring, saved notes, English PDF export, and mobile quiz interaction.
- Final live PDF QA (31 December 2026): the initial attempt returned a correct Tamil summary but the SDK omitted attachment metadata and the PDF result panel remained empty. After the one-shot routing fix, the same synthetic PDF produced a real Tamil response in 38 seconds, with all three distances (12, 18 and 15 m), mean 15 m, longest Trial B at 18 m, and the synthetic marker. The separate PDF Simplifier result panel rendered the answer and an enabled Save Note button. Antigravity reported `sent=1`, `uniqueReplies=1`, filtered flow notices, and a cleared composing status. The panel and marker were independently inspected. SDK document metadata remained absent, so the UI clearly labels `Routed by PDF intent (not SDK-verified)`. Marker retention can vary between IBM runs.
- IBM deployment and local signing credentials are not included in this repository. Configure your own instance before running the live integration.

## Public deployment on Vercel

Import this repository as a Vite project, use Node.js 24, and add the public `VITE_WXO_*` values from `.env.example`. Configure the three server-only values with the Vercel environment-variable dashboard: `WXO_JWT_PRIVATE_KEY` (the existing matching PEM key), `WXO_DEMO_ACCESS_CODE` (random, at least 16 characters), and `WXO_DEMO_SESSION_SECRET` (independent random, at least 32 characters). Do not commit any values. Deploy the frontend and `/api/wxo-token` together. It fails closed without configured secrets, requires the demo code, uses a signed secure HttpOnly session cookie and signs short-lived IBM RS256 tokens. The demo code is intended for invited reviewers; it is not an enforceable IBM message quota. Keep the IBM instance limits and authorization enabled. The local development server is unchanged. Production preview requires the serverless API.

Security regression tests cover missing credentials, unauthenticated and forged sessions, wrong codes, cross-origin submissions, signed JWT verification, expiry and no-store responses. Run `npm test` (11 tests).

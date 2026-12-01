# Codeship — Complete Technical Documentation

## Overview
Codeship (formerly LeetSync) is a full-stack developer tool designed to bridge the gap between solving coding challenges and building a professional portfolio. It automatically captures accepted LeetCode solutions in real-time and seamlessly syncs them to a connected GitHub repository. Additionally, it offers automated social broadcasting to platforms like LinkedIn, attaching highly customizable code snapshots.

---

## Tech Stack
- **Frontend Framework:** Next.js 16 (App Router), React 19
- **Styling & Animations:** CSS Modules, Framer Motion
- **Backend Infrastructure:** Next.js API Routes (Serverless, deployed on Vercel)
- **Database:** PostgreSQL (hosted on **Neon DB** — a serverless Postgres platform)
- **ORM:** Prisma Client v7 with the `@prisma/adapter-pg` driver adapter
- **Authentication:** NextAuth.js v4 with a Prisma Adapter
- **Extension APIs:** Chrome Extensions Manifest V3
- **Integrations:** GitHub REST API, LinkedIn UGC API, LeetCode GraphQL API, `html2canvas`, `@vercel/og` (Edge OG Image Generation)

---

## How the Extension Works (Data Pipeline)

The Chrome Extension operates silently in the background. Here is the exact step-by-step data pipeline with file references:

### Step 1 — Network Interception (`inject.js`)
Instead of brittle DOM scraping, `inject.js` is injected into the LeetCode page context via `content.js`. It overrides `window.fetch`:

```javascript
// inject.js — Lines 6-9
const originalFetch = window.fetch;
let lastSubmission = null;

window.fetch = async function (...args) { ... }
```

It intercepts two kinds of requests:
1. **Submission POST** (`/submit/`): Captures `typed_code`, `lang`, and `question_id` from the request body and saves them to `lastSubmission`.
2. **Status Polling** (`/check/`): Clones the response (so LeetCode's own code isn't affected) and checks if `data.state === "SUCCESS" && data.status_msg === "Accepted"`. When accepted, it extracts the problem title from the URL slug, constructs a payload with `title`, `titleSlug`, `code`, `language`, `runtime`, and `memory`, then fires a `window.postMessage` to the content script.

### Step 2 — Content Script Bridge (`content.js`)
`content.js` is the bridge between the page context and the extension context:
- It injects `inject.js` into the page via a `<script>` tag (lines 80-85).
- Listens for `window.postMessage` events of type `CODESHIP_SUBMISSION_ACCEPTED`.
- Shows a glassmorphic toast notification ("Pushing to GitHub...") using inline-styled DOM elements with CSS transitions.
- Forwards the payload to the Service Worker via `chrome.runtime.sendMessage({ type: "PUSH_TO_GITHUB", payload })`.
- Updates the toast to "Success" or "Failed" based on the Service Worker's response.

### Step 3 — Offscreen Image Generation (`background.js` → `offscreen.js` → `offscreen.html`)
When `background.js` receives a `PUSH_TO_GITHUB` message:

1. **Creates an offscreen document** using `chrome.offscreen.createDocument()` with the `DOM_PARSER` reason (lines 108-131). A global `creating` promise prevents concurrent creates.
2. Reads the user's preferred `imageTheme` from `chrome.storage.local`.
3. Sends a `GENERATE_IMAGE` message to `offscreen.js` with the code, language, title, and theme.
4. `offscreen.js` (lines 12-59) populates the offscreen document's hidden code editor UI — sets `codeInput.value`, triggers `langSelect` change, sets the filename, clicks the right theme swatch or randomizes — then calls `window.renderCanvas(3)` (a function defined in `offscreen.html`'s inline script that uses `html2canvas`) and returns the canvas as a Base64 PNG `dataUrl`.

### Step 4 — API Transmission (`background.js`)
After generating the image, `background.js`:
1. Reads `linkedInStyle` from `chrome.storage.local`.
2. Constructs the final payload: `{ ...submissionData, linkedInStyle, base64Image }`.
3. Sends a `POST` request to the deployed backend (`https://codeship-bay.vercel.app/api/submissions`) with `credentials: "include"` to attach the session cookie.
4. On success, sends `{ success: true }` back to the content script.
5. **On failure**, calls `enqueueSubmission(finalPayload)` to enter the retry queue.

### Step 5 — Exponential Backoff Retry Queue (`background.js`)
The retry system uses `chrome.storage.local` to persist a `retryQueue` array and `chrome.alarms` for scheduling:

```javascript
// background.js — Lines 94-106
async function enqueueSubmission(payload) {
  const data = await chrome.storage.local.get(["retryQueue"]);
  const queue = data.retryQueue || [];
  queue.push({ payload, retries: 0, lastAttempt: Date.now() });
  await chrome.storage.local.set({ retryQueue: queue });
  chrome.alarms.create(ALARM_NAME, { delayInMinutes: 1 });
}
```

`processQueue()` (lines 44-92) iterates the queue. For each item, it calculates `backoffTime = 60000 * Math.pow(2, item.retries)` — so delays are 1 min, 2 min, 4 min, 8 min, 16 min. After `MAX_RETRIES = 5` failures, the item is dropped. On success, it's removed from the queue. The queue persists across browser restarts because `chrome.storage.local` is durable.

---

## Backend Architecture (Next.js API Routes)

All backend logic lives in `src/app/api/` as serverless functions deployed on Vercel.

### `/api/auth/[...nextauth]/route.ts`
A thin catch-all route that delegates to NextAuth:
```typescript
const handler = NextAuth(authOptions);
export { handler as GET, handler as POST };
```
The real configuration is in `src/lib/auth.ts`.

### `/api/submissions/route.ts` — The Core Webhook (340 lines)
This is the most critical file. When the extension sends a captured submission, the following pipeline executes:

#### CORS Handling (lines 7-26)
A `getCorsHeaders()` helper reads the `origin` header from the request and dynamically sets `Access-Control-Allow-Origin` to that origin. The `OPTIONS` export handles preflight requests, returning `204 No Content` with the CORS headers. Crucially, `Access-Control-Allow-Credentials: "true"` is set when the origin isn't a wildcard, so the browser forwards session cookies from the extension.

#### Session & Input Validation (lines 74-94)
The `POST` handler:
1. Calls `getServerSession(authOptions)` to validate the session. Falls back to `body.email` if the session lacks an email.
2. Returns `401` if no email is found.
3. Destructures `{ title, titleSlug, code, language, runtime, memory, linkedInStyle, base64Image }` from the request body.
4. Returns `400` if required fields are missing.

#### Database Lookup & Token Retrieval (lines 96-111)
Uses Prisma to find the user by email, including their linked `accounts` and `submissions`:
```typescript
const user = await prisma.user.findUnique({
  where: { email },
  include: { accounts: true, submissions: true }
});
const githubAccount = user?.accounts?.find(a => a.provider === "github");
const githubToken = githubAccount?.access_token;
```
Returns `400` if no GitHub token or target repo is configured.

#### Idempotency Check (lines 113-125)
Generates a SHA-256 hash of `code + titleSlug` using Node's `crypto` module. Queries the database for an existing submission with the same `codeHash` and `userId`. If found, returns early with `"Duplicate submission skipped."` — preventing re-pushes of identical code.

#### LeetCode GraphQL Enrichment (lines 127-157)
Fetches additional problem metadata from LeetCode's public GraphQL API:
```graphql
query questionData($titleSlug: String!) {
  question(titleSlug: $titleSlug) {
    questionFrontendId
    title
    content
    difficulty
  }
}
```
This gives us the official problem number (e.g., "1."), difficulty color, and full HTML problem description for the README. If this call fails, it degrades gracefully — the push still happens with the original title.

#### GitHub Push (lines 159-175)
The `pushToGitHub()` helper (lines 38-72) performs an upsert via the GitHub Contents API:
1. **GET** the existing file at the path to retrieve its `sha` (required for updates).
2. **PUT** the file with the content Base64-encoded, the commit message, and the `sha` (if updating).
3. The code file goes to `problems/{titleSlug}/solution.{ext}`.
4. A `README.md` with the full problem description goes to `problems/{titleSlug}/README.md`.

#### Root Stats README (lines 190-207)
After every push, the backend queries ALL of the user's submissions, computes unique solved count, total submission count, and languages used, then pushes an auto-generated `README.md` to the repository root showing live stats.

#### LinkedIn Social Broadcasting (lines 209-326)
If `user.autoLinkedIn` is enabled and a LinkedIn OAuth token exists:
1. **Post text generation**: Picks from 4 pre-written post templates (or uses a specific style index from `linkedInStyle`). Templates include title, language, runtime stats, and a deep link to the solution on GitHub.
2. **Image upload** (3-step LinkedIn UGC flow):
   - **Register Upload**: POST to `https://api.linkedin.com/v2/assets?action=registerUpload` to get an upload URL and asset URN.
   - **Upload Image**: PUT the PNG buffer to the upload URL.
   - **Create Post**: POST to `https://api.linkedin.com/v2/ugcPosts` with the post text, the media asset, and `shareMediaCategory: "IMAGE"`.

### `/api/settings/route.ts`
Three HTTP methods:
- **GET**: Returns the user's `targetRepo`, `autoLinkedIn` toggle, and whether LinkedIn is connected (by checking if any `Account` has `provider === 'linkedin'`).
- **POST**: Updates `targetRepo` and `autoLinkedIn` in the database.
- **DELETE**: Disconnects an OAuth provider by deleting the `Account` record. If disconnecting LinkedIn, also sets `autoLinkedIn: false`.

### `/api/github/repos/route.ts`
Fetches the user's GitHub repositories (up to 100, sorted by last updated) using their stored OAuth token, and returns a simplified list of `{ id, name, private, url }`.

### `/api/report/route.ts`
Accepts bug reports and feedback from both the web app and the extension (with its own CORS handling). Stores them in the `Report` table with optional `consoleLogs` (captured from the Service Worker's log buffer).

### `/api/testimonials/route.ts`
GET returns all testimonials ordered by `createdAt desc`. POST creates a new testimonial requiring `name`, `text`, and `avatar`.

### `/api/og/route.tsx`
An Edge Function that generates Open Graph images using `@vercel/og` (`ImageResponse`). Renders a GitHub-Dark-themed code card with the problem title, language, code snippet (first 14 lines), and an "Accepted" badge. Used as a fallback when the extension doesn't provide a `base64Image`.

---

## Database Architecture (Prisma + Neon DB)

### Why Neon DB
The database is a PostgreSQL instance hosted on **Neon DB** (a serverless Postgres platform). The connection string in `.env.local` points to `ep-jolly-unit-atoxfd45-pooler.c-9.us-east-1.aws.neon.tech/neondb`. Neon provides connection pooling, auto-scaling, and branching — ideal for serverless deployments on Vercel where cold starts need fast connections.

### Prisma Client Setup (`src/lib/db.ts`)
The database client uses Prisma's **driver adapter pattern** with the `pg` package:
```typescript
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });
```
This uses `@prisma/adapter-pg` (the official Prisma PostgreSQL driver adapter) instead of the default query engine, giving better performance with Neon's connection pooler. A global singleton pattern prevents creating multiple `Pool` instances during Next.js hot reloads in development.

A `uselibpqcompat=true` query parameter is appended to the connection string to fix a Node Postgres v9 SSL mode security warning specific to Neon's pooler.

### Schema Models (`prisma/schema.prisma`)

| Model | Purpose | Key Fields |
|-------|---------|------------|
| **User** | Core user entity | `id`, `email`, `githubPat`, `targetRepo`, `autoTweet`, `autoLinkedIn` |
| **Account** | OAuth tokens (NextAuth adapter model) | `provider`, `providerAccountId`, `access_token`, `refresh_token` |
| **Session** | Active login sessions | `sessionToken`, `expires` |
| **VerificationToken** | Email verification tokens | `identifier`, `token` |
| **Submission** | Synced LeetCode solutions | `title`, `language`, `codeHash`, `runtime`, `memory` |
| **Report** | Bug reports & feedback | `description`, `type`, `consoleLogs`, `source` (web/extension) |
| **Testimonial** | User testimonials | `name`, `handle`, `text`, `avatar` |

Key relationships:
- `User → Account`: One-to-many (`onDelete: Cascade`). A user can have multiple OAuth accounts (GitHub, LinkedIn).
- `User → Session`: One-to-many (`onDelete: Cascade`).
- `User → Submission`: One-to-many (`onDelete: Cascade`).
- `Account` has a compound unique on `[provider, providerAccountId]`.

### Prisma Configuration (`prisma.config.ts`)
Loads `.env.local` via `dotenv` so Prisma CLI commands (`prisma migrate`, `prisma generate`) can access the `DATABASE_URL`.

---

## Authentication Flow (`src/lib/auth.ts`)

### NextAuth Configuration
Uses `NextAuth.js v4` with:
- **PrismaAdapter**: Bridges NextAuth to the PostgreSQL database for storing Users, Accounts, and Sessions.
- **Providers**: GitHub OAuth (with `repo` scope for push access) and LinkedIn OAuth (with `w_member_social` scope for posting).
- **Cookie Configuration**: Session cookies use `SameSite: 'none'` and `Secure: true` so they work cross-origin between the Chrome Extension (`chrome-extension://` protocol) and the web app (`https://codeship-bay.vercel.app`). In production, cookies are prefixed with `__Secure-` for added security.

### Token Refresh on Sign-In
The `signIn` callback updates the stored `access_token`, `refresh_token`, and `expires_at` every time the user signs in:
```typescript
signIn: async ({ account }) => {
  if (account) {
    try {
      await prisma.account.update({
        where: {
          provider_providerAccountId: {
            provider: account.provider,
            providerAccountId: account.providerAccountId,
          },
        },
        data: {
          access_token: account.access_token,
          refresh_token: account.refresh_token,
          expires_at: account.expires_at,
        },
      });
    } catch (e) {
      // Account doesn't exist yet, it will be created by the adapter
    }
  }
  return true;
}
```
This ensures the database always has the latest valid token, even if tokens are rotated by the OAuth provider.

### Session Enrichment
The `session` callback injects `user.id` into the session object so API routes can access the authenticated user's database ID directly.

---

## Chrome Extension — Full Architecture Deep Dive

The Chrome Extension is the heart of Codeship. It's a Manifest V3 extension built entirely in vanilla JavaScript (no React, no bundler, no build step) across 11 files totaling ~280KB. Below is a complete breakdown of its architecture, every file, every design decision, and how they all connect.

### Directory Structure & File Map

```
chrome-extension/
├── manifest.json          (844B)   — Extension config & permissions
├── content.js             (4.6KB)  — Injected into LeetCode pages, bridges page↔extension
├── inject.js              (2.5KB)  — Runs in page context, intercepts fetch() calls
├── background.js          (6.5KB)  — Service Worker: orchestrator, retry queue, log capture
├── offscreen.html         (19.5KB) — Hidden DOM document for image rendering
├── offscreen_core.js      (34.2KB) — Custom syntax highlighter + theme engine + render logic
├── offscreen.js           (2.1KB)  — Message handler that drives offscreen.html programmatically
├── popup.html             (10KB)   — Extension popup UI markup + inline CSS
├── popup.js               (8.5KB)  — Popup logic: theme preview, settings persistence, reports
├── html2canvas.min.js     (198KB)  — Third-party library for DOM→Canvas capture
└── logo.png               (45KB)   — Codeship logo used in watermarks and popup
```

### The 4-Context Architecture

Chrome Extensions run code in **isolated contexts** that cannot directly call each other's functions. Codeship uses 4 distinct contexts that communicate through message passing:

```
┌─────────────────────────────────────────────────────────────────────┐
│ LeetCode Tab                                                        │
│                                                                     │
│  ┌──────────────────┐    window.postMessage    ┌──────────────────┐ │
│  │   inject.js      │ ──────────────────────→  │   content.js     │ │
│  │  (Page Context)  │                          │ (Content Script) │ │
│  │                  │                          │                  │ │
│  │ • Overrides      │                          │ • Receives msg   │ │
│  │   window.fetch   │                          │ • Shows toast UI │ │
│  │ • Captures code  │                          │ • Forwards to BG │ │
│  └──────────────────┘                          └───────┬──────────┘ │
│                                                        │            │
└────────────────────────────────────────────────────────│────────────┘
                                                         │
                                        chrome.runtime.sendMessage
                                                         │
                    ┌────────────────────────────────────┐
                    │         background.js               │
                    │       (Service Worker)               │
                    │                                      │
                    │ • Receives PUSH_TO_GITHUB            │
                    │ • Creates offscreen document         │
                    │ • Sends GENERATE_IMAGE to offscreen  │
                    │ • Fetches API with credentials       │
                    │ • Manages retry queue with alarms    │
                    │ • Captures console logs              │
                    └───────────┬──────────────────────────┘
                                │
                   chrome.runtime.sendMessage
                                │
              ┌─────────────────┘
              ▼
┌──────────────────────────────────────┐
│  offscreen.html + offscreen.js       │
│    (Offscreen Document)              │
│                                      │
│ • Has full DOM access                │
│ • Receives code + theme + language   │
│ • Renders via custom syntax engine   │
│ • Captures via html2canvas           │
│ • Returns Base64 PNG dataUrl         │
└──────────────────────────────────────┘

              ┌──────────────────────────────────────┐
              │  popup.html + popup.js               │
              │    (Popup Context — transient)       │
              │                                      │
              │ • Settings UI for themes & styles    │
              │ • Reads/writes chrome.storage.local  │
              │ • Report issue form + log fetching   │
              │ • Live theme preview                 │
              └──────────────────────────────────────┘
```

**Why 4 contexts?** Chrome MV3 forces this separation for security. `inject.js` must run in the page context to override `window.fetch` (content scripts can't access the page's JS globals). `content.js` runs in an isolated content script context (can access the DOM but not page JS globals, and can access `chrome.runtime`). `background.js` is a Service Worker (no DOM, but has access to all Chrome APIs). `offscreen.html` is a hidden document created solely to have a DOM for `html2canvas`.

---

### File 1: `manifest.json` — The Blueprint

```json
{
  "manifest_version": 3,
  "name": "Codeship Auto-Pusher",
  "version": "1.0.0",
  "permissions": ["storage", "webRequest", "cookies", "alarms", "offscreen"],
  "host_permissions": [
    "https://leetcode.com/*",
    "http://localhost:3000/*",
    "https://codeship-bay.vercel.app/*"
  ],
  "background": { "service_worker": "background.js" },
  "content_scripts": [{
    "matches": ["https://leetcode.com/problems/*"],
    "js": ["content.js"],
    "run_at": "document_idle"
  }],
  "action": { "default_popup": "popup.html" },
  "web_accessible_resources": [{
    "resources": ["inject.js"],
    "matches": ["https://leetcode.com/*"]
  }]
}
```

**Design decisions explained**:

| Permission | Why I need it |
|-----------|---------------|
| `storage` | Persist the retry queue, user's image theme preference, and LinkedIn post style across browser restarts |
| `webRequest` | Monitor network requests (used alongside the fetch override for reliability) |
| `cookies` | Read session cookies to authenticate API calls to the Next.js backend |
| `alarms` | Schedule exponential backoff retries — `chrome.alarms` persist even when the Service Worker is terminated by Chrome |
| `offscreen` | Create hidden DOM documents for `html2canvas` image generation (MV3 Service Workers have no DOM) |

**`host_permissions`**: These declare which origins the extension can make cross-origin requests to AND read cookies from. Without `https://codeship-bay.vercel.app/*`, the `credentials: "include"` flag on fetch wouldn't attach the session cookie. Without `https://leetcode.com/*`, the content script couldn't be injected.

**`content_scripts.run_at: "document_idle"`**: The content script is injected after the page finishes loading. This is important because LeetCode is an SPA — we need to inject *after* the initial DOM is ready so our `<script>` tag injection of `inject.js` works immediately.

**`web_accessible_resources`**: `inject.js` must be listed here because `content.js` creates a `<script src="chrome.runtime.getURL('inject.js')">` tag that the LeetCode page loads. Without this declaration, the page would get a `net::ERR_BLOCKED_BY_CLIENT` error because extensions' internal files aren't accessible to web pages by default.

---

### File 2: `inject.js` — The Network Interceptor (Page Context)

**Purpose**: Override `window.fetch` to capture LeetCode submission data directly from network payloads.

**Why it runs in the page context**: Content scripts run in an isolated world — they share the DOM with the page but have their own JavaScript scope. This means a content script *cannot* override `window.fetch` as seen by LeetCode's JavaScript. To intercept LeetCode's own `fetch` calls, I need code running in the **page's JavaScript context**. `inject.js` achieves this by being loaded as a regular `<script>` tag.

**Two-phase interception pattern**:

LeetCode's submission flow involves two API calls:
1. **Phase 1 — Submit** (`POST /submit/{id}/`): LeetCode sends the user's code to its backend. My interceptor parses the request body to extract `typed_code`, `lang`, and `question_id`, storing them in `lastSubmission`.
2. **Phase 2 — Poll** (`GET /check/{submission_id}/`): LeetCode polls this endpoint repeatedly until the judge finishes. My interceptor **clones** each response (`response.clone()`) so LeetCode's own code can still read the original, then checks the clone for `state === "SUCCESS" && status_msg === "Accepted"`.

**Key implementation details**:

```javascript
// The idempotency guard — prevents double-injection
if (!window.__CODESHIP_INJECTED) {
  window.__CODESHIP_INJECTED = true;

  const originalFetch = window.fetch;  // Save the real fetch
  let lastSubmission = null;           // Stores Phase 1 data

  window.fetch = async function (...args) {
    // ... interception logic ...
    const response = await originalFetch.apply(this, args);  // Call real fetch
    // ... check response ...
    return response;  // Return original response to LeetCode
  };
}
```

- **`window.__CODESHIP_INJECTED` guard** (line 3): If `content.js` runs multiple times (e.g., SPA navigation), this boolean prevents stacking multiple fetch overrides, which would cause duplicate submissions.
- **`response.clone()`** (line 36): Critical — `Response.body` is a ReadableStream that can only be consumed once. Without cloning, calling `.json()` on the response would break LeetCode's own code that tries to read the same response.
- **Title extraction from URL** (line 44): Instead of relying on DOM elements (which change frequently), I extract the problem slug from `window.location.pathname` using the regex `/\/problems\/([^\/]+)/` and convert it to Title Case. This is 100% independent of LeetCode's UI.
- **`window.postMessage`** (line 58): This is the *only* way to communicate from the page context to the content script. The message includes `type: "CODESHIP_SUBMISSION_ACCEPTED"` so the content script can filter it.

---

### File 3: `content.js` — The Context Bridge + Toast UI (Content Script)

**Purpose**: Two jobs — (1) inject `inject.js` into the page context, and (2) bridge messages from the page to the Service Worker while showing user-facing toast notifications.

**Job 1 — Script injection** (lines 79-85):
```javascript
const script = document.createElement('script');
script.src = chrome.runtime.getURL('inject.js');
script.onload = function() { this.remove(); };
(document.head || document.documentElement).appendChild(script);
```
This creates a `<script>` tag pointing to the extension's internal `inject.js` file (resolved via `chrome.runtime.getURL`). Once loaded, the script tag removes itself from the DOM to stay clean. The `inject.js` code is now running in the page's JavaScript context with access to `window.fetch`.

**Job 2 — Message bridge** (lines 88-111):
```javascript
window.addEventListener("message", (event) => {
  if (event.source !== window) return;  // Only accept messages from ourselves
  if (event.data.type === "CODESHIP_SUBMISSION_ACCEPTED") {
    showToast("Pushing to GitHub...", "syncing");
    chrome.runtime.sendMessage({
      type: "PUSH_TO_GITHUB",
      payload: event.data.payload
    }, (response) => {
      if (response && response.success) {
        showToast("Success: Pushed to GitHub!", "success");
      } else {
        showToast("Failed: " + (response?.error || "Unknown error"), "error");
      }
    });
  }
});
```
- **`event.source !== window` check**: Security — only accept messages from the same window, not from iframes or other sources.
- **`chrome.runtime.sendMessage`**: This is the bridge — content scripts have access to the `chrome.runtime` API, which lets them communicate with the Service Worker. The page context (`inject.js`) does NOT have this access, which is why the bridge is necessary.

**Job 3 — Toast notification system** (lines 5-76):

I built a custom glassmorphic toast notification that renders directly on the LeetCode page. Key design decisions:

- **All styles are inline** — I can't use CSS files because content scripts' stylesheets can be overridden by the page's CSS. Inline styles guarantee the toast looks correct regardless of LeetCode's styling.
- **Glassmorphism**: `background: rgba(18, 18, 18, 0.85)` + `backdropFilter: blur(12px)` + `border: 1px solid rgba(255,255,255,0.06)` creates a frosted glass effect.
- **Spring animation**: The toast enters with `transform: translateY(100px) scale(0.95); opacity: 0` and animates to natural position using `cubic-bezier(0.16, 1, 0.3, 1)` — this is a spring-like easing curve that slightly overshoots for a satisfying "pop-in" feel.
- **Three states with SVG icons**: `syncing` shows a spinning loader SVG, `success` shows a green checkmark, `error` shows a red X. Each SVG is fully inline (no external dependencies).
- **Singleton pattern**: `document.getElementById("codeship-toast")` removes any existing toast before creating a new one.
- **Auto-dismiss**: Non-syncing toasts auto-remove after 5 seconds with a slide-down exit animation.
- **CSS keyframe injection**: A `@keyframes spin` animation is injected into `<head>` once (guarded by `#codeship-styles` ID check) for the spinning loader.

---

### File 4: `background.js` — The Central Orchestrator (Service Worker)

This is the most complex extension file (217 lines). It handles four major responsibilities:

#### Responsibility 1 — Console Log Capture (lines 5-34)

```javascript
const MAX_LOGS = 50;
const backgroundLogs = [];

function captureLog(level, args) {
  const message = args.map(arg =>
    typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
  ).join(' ');
  backgroundLogs.push(`[${new Date().toISOString()}] [${level.toUpperCase()}] ${message}`);
  if (backgroundLogs.length > MAX_LOGS) backgroundLogs.shift();
}

const originalLog = console.log;
console.log = function(...args) {
  captureLog('log', args);
  originalLog.apply(console, args);
};
// Same for console.error and console.warn
```

**Why this exists**: Service Workers don't have persistent DevTools. When a user reports "my submissions aren't syncing," I can't ask them to open DevTools and screenshot the console. This system wraps `console.log/error/warn` to capture the last 50 entries in an in-memory ring buffer (`backgroundLogs.shift()` evicts the oldest when full). The popup's "Copy Debug Logs" button and the Report Issue form both fetch these logs via the `GET_CONSOLE_LOGS` message type.

#### Responsibility 2 — Message Routing (lines 133-216)

The Service Worker listens for two message types:

1. **`GET_CONSOLE_LOGS`** (line 134): Returns `{ logs: backgroundLogs }` to the popup for debugging.
2. **`PUSH_TO_GITHUB`** (lines 139-215): The main submission pipeline. This is an `async` IIFE inside the listener because `chrome.runtime.onMessage` listeners can't be async directly (they must return `true` synchronously to keep the message channel open for the async response).

The `PUSH_TO_GITHUB` handler does:
1. Calls `setupOffscreenDocument('offscreen.html')` to ensure the offscreen DOM exists.
2. Waits 500ms (`setTimeout`) for the offscreen DOM to fully parse and fonts to load.
3. Reads `imageTheme` from `chrome.storage.local`.
4. Sends a `GENERATE_IMAGE` message to the offscreen document and awaits the Base64 PNG response.
5. Reads `linkedInStyle` from `chrome.storage.local`.
6. Constructs the final payload: `{ ...submissionData, linkedInStyle, base64Image }`.
7. Sends a `POST` to `https://codeship-bay.vercel.app/api/submissions` with `credentials: "include"`.
8. On success: sends `{ success: true }` back to `content.js` → toast turns green.
9. On failure: calls `enqueueSubmission(finalPayload)` → toast shows error, but submission is queued for retry.

**`return true` on line 214**: This is critical. In Chrome's message passing, the `sendResponse` callback is only valid while the message channel is open. Returning `true` from the listener tells Chrome "I will call `sendResponse` asynchronously later," keeping the channel alive.

#### Responsibility 3 — Offscreen Document Management (lines 108-131)

```javascript
let creating; // Global promise to prevent concurrent creates

async function setupOffscreenDocument(path) {
  const offscreenUrl = chrome.runtime.getURL(path);
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT'],
    documentUrls: [offscreenUrl]
  });

  if (existingContexts.length > 0) return;  // Already exists

  if (creating) {
    await creating;  // Another call is already creating it
  } else {
    creating = chrome.offscreen.createDocument({
      url: path,
      reasons: ['DOM_PARSER'],
      justification: 'Generate code snapshot image with html2canvas'
    });
    await creating;
    creating = null;
  }
}
```

**The race condition problem**: If two submissions arrive simultaneously (e.g., the user rapidly solves two problems), both would try to call `chrome.offscreen.createDocument()`. But Chrome only allows ONE offscreen document at a time — the second call would throw an error. The `creating` promise acts as a mutex: the second call sees `creating` is truthy, awaits it, and by the time it resolves, the document already exists.

**`chrome.runtime.getContexts()`**: This MV3 API checks if an offscreen document is already alive. If yes, skip creation entirely. This handles the case where the document was created by a previous submission and hasn't been garbage collected yet.

#### Responsibility 4 — Exponential Backoff Retry Queue (lines 38-106)

```javascript
const ALARM_NAME = "codeship-retry-alarm";
const MAX_RETRIES = 5;

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) processQueue();
});
```

**`enqueueSubmission(payload)`** (lines 94-106): When the API call fails, the submission payload is pushed into a `retryQueue` array in `chrome.storage.local` with `{ payload, retries: 0, lastAttempt: Date.now() }`, and a Chrome Alarm is set for 1 minute.

**`processQueue()`** (lines 44-92): When the alarm fires:
1. Reads the queue from `chrome.storage.local`.
2. If empty, clears the alarm and returns.
3. For each item, calculates `backoffTime = 60000 * Math.pow(2, item.retries)`:
   - Retry 0: wait 1 min (60,000ms)
   - Retry 1: wait 2 min (120,000ms)
   - Retry 2: wait 4 min (240,000ms)
   - Retry 3: wait 8 min (480,000ms)
   - Retry 4: wait 16 min (960,000ms)
   - Retry 5: **dropped** (after ~31 min total)
4. If `Date.now() - item.lastAttempt < backoffTime`, skip this item (not ready yet).
5. If the retry fetch succeeds, remove the item.
6. If the retry fetch fails and `retries < MAX_RETRIES`, increment retries and keep in queue.
7. Saves updated queue back to `chrome.storage.local` and creates a new alarm if items remain.

**Why `chrome.storage.local` + `chrome.alarms`**: Both survive Service Worker termination AND browser restarts. If Chrome kills the Service Worker after 30 seconds of inactivity (normal MV3 behavior), the alarm will wake it back up when it fires. If the user closes their laptop and reopens it, the alarm is still scheduled and the queue is still in storage.

---

### File 5: `offscreen.html` — The Code-to-Image Engine (481 lines)

This is not just a thin wrapper — it's a **fully self-contained code snapshot application** with its own syntax highlighting engine, theme system, typography controls, background system, and rendering pipeline. I built this entire thing from scratch.

**Structure**:
```
offscreen.html
├── <head>
│   ├── html2canvas.min.js (loaded first)
│   ├── Google Fonts: 7 monospace fonts loaded via CDN
│   │   (JetBrains Mono, Fira Code, Source Code Pro,
│   │    IBM Plex Mono, Space Mono, Roboto Mono, Inconsolata)
│   └── 264 lines of CSS (controls panel + preview styling)
│
├── <body>
│   ├── #controls (left panel — 340px sidebar)
│   │   ├── Code textarea input
│   │   ├── Language selector (16 languages)
│   │   ├── Filename input
│   │   ├── Theme grid (22 searchable theme swatches)
│   │   ├── Background grid (16 presets + custom gradient/solid/image)
│   │   ├── Typography (font family, size 10-24px, line height 1.2-2.2)
│   │   ├── Frame controls (padding 0-120px, shadow none/soft/medium/large)
│   │   ├── Toggle switches (window chrome, filename, line numbers, rounded corners)
│   │   ├── Advanced options (line highlighting, grain texture, watermark, export scale 1-4x)
│   │   ├── Randomize button
│   │   └── Download PNG / Copy to Clipboard buttons
│   │
│   └── #previewWrap (right panel — live preview)
│       └── #exportStage (the element html2canvas captures)
│           ├── #card (the code editor card)
│           │   ├── #titlebar (macOS dots + filename)
│           │   ├── #codeBody (line numbers + syntax-highlighted code)
│           │   └── #watermark (Codeship branding)
│           └── #noiseOverlay (optional grain texture via SVG filter)
│
├── offscreen_core.js (34KB — theme engine + syntax highlighter + render logic)
└── offscreen.js (2KB — message handler for automated capture)
```

---

### File 6: `offscreen_core.js` — Custom Syntax Highlighting Engine (761 lines)

This is the brain of the image generator. I wrote a complete syntax highlighting engine from scratch instead of using a library like Prism.js or Highlight.js, because those libraries are heavy (~50KB+), require CSS theme files, and would need a build step to bundle. My tokenizer is 200 lines of vanilla JS.

#### Theme System (lines 1-137)

22 editor themes, each defined as an object with 13 color properties:

```javascript
const THEMES = {
  tokyoNight: {
    label: 'Tokyo Night',
    bg: '#1a1b26',        // Editor background
    chrome: '#16161e',    // Title bar background
    text: '#a9b1d6',      // Default text color
    comment: '#565f89',   // Comment color
    string: '#9ece6a',    // String literal color
    keyword: '#bb9af7',   // Keyword color (const, function, if, etc.)
    func: '#7aa2f7',      // Function name color
    number: '#ff9e64',    // Number literal color
    cls: '#2ac3de',       // Class/type name color
    punct: '#89ddff',     // Punctuation color (brackets, semicolons)
    variable: '#c0caf5',  // Variable name color
    lineNum: '#3b3f58',   // Line number gutter color
    dots: ['#f7768e', '#e0af68', '#9ece6a']  // macOS traffic light colors
  },
  // ... 21 more themes (dracula, nord, monokai, githubDark, oneDark,
  //     synthwave, catppuccin, gruvbox, solarized, ayuDark, palenight,
  //     nightOwl, rosePine, cobalt2, shadesOfPurple, vesper, horizon,
  //     panda, githubLight, solarizedLight, rosePineDawn)
};
```

Three themes have a `light: true` flag (GitHub Light, Solarized Light, Rosé Pine Dawn) which switches the line highlight overlay from `rgba(255,255,255,0.05)` to `rgba(0,0,0,0.05)`.

#### Custom Tokenizer (lines 178-384)

I wrote three tokenizer functions:

1. **`tokenizeGeneric(code, cfg)`** (lines 202-277) — Handles C-like and Python-like languages. Processes the code character by character:
   - **Line comments**: Detects `//` or `#` (configured per language) and captures until newline.
   - **Block comments**: Detects `/* ... */` pairs.
   - **String literals**: Handles `"`, `'`, and backtick `` ` `` strings with `\\` escape handling.
   - **Numbers**: Matches `[0-9]` at word boundaries, supports hex (`0x`), floats, and underscores.
   - **Identifiers**: Matches `[A-Za-z_$]` sequences, then classifies them:
     - If the word is in the language's keyword set → `keyword` token
     - If the word is followed by `(` → `func` token (it's a function call)
     - If the word starts with uppercase and is >1 char → `cls` token (it's a class/type name)
     - Otherwise → `plain` token
   - **Whitespace**: Groups consecutive spaces/tabs into a single `plain` token for efficiency.
   - **Newlines**: Emit as `nl` tokens (used to split into lines later).
   - **Punctuation**: Everything else is a `punct` token.

2. **`tokenizeCss(code)`** (lines 279-325) — CSS-aware tokenizer that understands `.class` and `#id` selectors (classified as `cls` tokens), CSS property names followed by `:` (classified as `func` tokens), and CSS values.

3. **`tokenizeHtml(code)`** (lines 327-384) — HTML-aware tokenizer that parses `<tag attr="value">` structures: tag names become `keyword` tokens, attribute names become `func` tokens, and attribute values in quotes become `string` tokens. Also handles `<!-- comments -->`.

**Language configurations** (lines 178-195):
```javascript
const LANG_CONFIG = {
  javascript: {
    line: '//',           // Line comment prefix
    block: ['/*', '*/'],  // Block comment delimiters
    kw: ['const', 'let', 'var', 'function', 'return', 'if', ...]
  },
  python: {
    line: '#',
    block: null,          // Python has no block comments
    kw: ['def', 'return', 'if', 'elif', 'else', 'for', ...]
  },
  // 14 more languages: typescript, html, css, json, bash, go,
  //   rust, java, cpp, php, ruby, sql, yaml, plain
};
```

#### Rendering Pipeline (lines 404-585)

**`highlightToHtml(code, lang, theme, highlightSet)`** (lines 404-440):
1. Selects the right tokenizer based on the language config.
2. Runs tokenization to get an array of `{ t: 'keyword'|'string'|..., s: 'const'|'"hello"'|... }` tokens.
3. Splits tokens at `nl` (newline) boundaries into per-line arrays.
4. For each line, generates `<div class="line">` containing `<span style="color:${color}">${escaped_text}</span>` for each token.
5. If the line number is in `highlightSet`, adds a highlight overlay background with a left-border accent.

**`render()`** (lines 530-585): Updates the entire preview by:
1. Setting the background gradient/solid/image on `#exportStage`.
2. Applying the selected theme colors to the card, title bar, dots, and code body.
3. Setting font family from `FONT_MAP` (7 monospace fonts).
4. Running `highlightToHtml()` to generate the syntax-highlighted HTML.
5. Generating line numbers.
6. Toggling watermark, noise overlay, window chrome, rounded corners.

**`renderCanvas(scale)`** (lines 691-699): The function that `offscreen.js` calls:
```javascript
async function renderCanvas(scale) {
  const stage = document.getElementById('exportStage');
  return html2canvas(stage, {
    scale: scale,           // 1x, 2x, 3x (default), or 4x resolution
    backgroundColor: null,  // Transparent (background comes from the stage)
    useCORS: true,          // Allow cross-origin fonts
    logging: false          // Suppress html2canvas debug logs
  });
}
```
This function is assigned to `window.renderCanvas` so `offscreen.js` can call it from the extension context.

#### Background System (lines 156-173)

16 preset backgrounds + a custom background system:
```javascript
const BACKGROUNDS = [
  { label: 'Aurora',       css: 'linear-gradient(135deg, #0f2027, #203a43, #2c5364)' },
  { label: 'Violet',       css: 'linear-gradient(135deg, #7f2ee6, #3b0fa3)' },
  { label: 'Sunset',       css: 'linear-gradient(135deg, #ff6a00, #ee0979)' },
  // ... 13 more gradients/solids ...
  { label: 'Mesh Aurora',  css: 'radial-gradient(at 15% 20%, #7c8cff ...)' },  // Mesh gradient
  { label: 'Noir',         css: '#111114' },                                     // Solid dark
  { label: 'Pure White',   css: '#ffffff' },                                     // Solid white
];
```

The custom background panel (lines 628-676) supports three modes:
- **Gradient**: Two color pickers + angle slider (0-360°)
- **Solid**: Single color picker
- **Image**: File upload via `FileReader.readAsDataURL()`

#### Randomize Feature (lines 678-688)

The "🎲 Randomize look" button picks a random theme AND a random background, then re-renders everything. This is what the automated offscreen capture uses when `imageTheme === "random"`.

---

### File 7: `offscreen.js` — The Programmatic Driver (60 lines)

This is the glue between `background.js` and `offscreen.html`. When the Service Worker needs an image, it sends a message that `offscreen.js` handles:

```javascript
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.target === 'offscreen' && message.type === 'GENERATE_IMAGE') {
    handleGenerateImage(message.data).then(dataUrl => {
      sendResponse({ success: true, dataUrl });
    }).catch(err => {
      sendResponse({ success: false, error: err.toString() });
    });
    return true;  // Keep channel open for async response
  }
});
```

**`handleGenerateImage({ code, language, title, imageTheme })`** (lines 12-59):

This function programmatically drives the offscreen document's UI as if a user were interacting with it:

1. **Set the code**: Finds `#codeInput` textarea, sets `.value = code`, and dispatches an `input` event so the `offscreen_core.js` event listener triggers a re-render.
2. **Set the language**: Finds `#langSelect` dropdown, sets `.value = language`, dispatches a `change` event (which also updates the filename extension automatically via the `EXT_MAP` listener in `offscreen_core.js`).
3. **Set the filename**: Sets `#filenameInput.value` to the problem title.
4. **Set the theme**: If `imageTheme !== 'random'`, finds the `.theme-swatch[data-key="${imageTheme}"]` element and `.click()`s it. If `imageTheme === 'random'` or the swatch isn't found, clicks the `#randomizeBtn` instead.
5. **Wait 500ms**: `await new Promise(r => setTimeout(r, 500))` — gives time for Google Fonts to finish loading and the DOM to settle after all the state updates.
6. **Capture**: Calls `window.renderCanvas(3)` (3x resolution for crisp images) and returns `canvas.toDataURL('image/png')` — a Base64-encoded PNG string.

**Why programmatic driving instead of direct function calls**: The `offscreen_core.js` script manages its own internal state object and re-renders the preview whenever controls change. By dispatching real DOM events (`input`, `change`, `click`), I ensure the internal state stays in sync with the visual output. Calling `render()` directly would skip the state updates and produce incorrect output.

---

### File 8: `popup.html` — The Extension Settings Panel (240 lines)

The popup is what users see when they click the Codeship icon in Chrome's toolbar. It's a self-contained HTML document with inline CSS.

**Design language**:
- **Dark glass UI**: `background: linear-gradient(145deg, #09090b, #000000)` with `backdrop-filter: blur(20px)`.
- **Apple-inspired typography**: `-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI"` font stack.
- **Micro-interactions**: Buttons have `cubic-bezier(0.16, 1, 0.3, 1)` transitions (spring easing) with subtle `translateY(-1px)` hover lifts.
- **Compact layout**: Fixed width of 280px with 24px padding — optimized for Chrome's popup size constraints.

**UI sections** (top to bottom):
1. **Header**: "Codeship v1.1" with a green status dot + "Listening for submissions" indicator.
2. **Description**: Brief explanation of what the extension does.
3. **Code Image Theme dropdown** (`#imageTheme`): 22 themes + "Random Rotation (Default)". Below it is a **live theme preview** (`#themePreview`) that shows a mini code editor with the selected theme's colors applied in real-time.
4. **Copy Debug Logs button** (`#logBtn`): Fetches logs from the Service Worker and copies to clipboard.
5. **LinkedIn Post Style dropdown** (`#postStyle`): 4 styles — "Random Rotation", "Clean & Professional", "Enthusiastic Hacker", "Goal Celebration", "Brief & Direct".
6. **View Dashboard link**: Opens `https://codeship-bay.vercel.app/dashboard` in a new tab.
7. **Report Issue button**: Toggles a collapsible form with a type selector (Bug/Feedback), description textarea, and "Submit with Logs" button.

---

### File 9: `popup.js` — Popup Logic & State Management (166 lines)

All popup logic runs inside a `DOMContentLoaded` listener because the popup's DOM must be fully loaded before JavaScript accesses it.

**Settings persistence pattern**:
```javascript
// On open: hydrate UI from storage
chrome.storage.local.get(['linkedInStyle'], (result) => {
  postStyleSelect.value = result.linkedInStyle || 'random';
});

// On change: persist to storage immediately
postStyleSelect.addEventListener('change', (e) => {
  chrome.storage.local.set({ linkedInStyle: e.target.value });
});
```

**Why `chrome.storage.local` instead of `localStorage`**: The popup is transient — Chrome destroys its entire DOM and JavaScript context every time it closes. `localStorage` is scoped to the popup's origin and would persist, but `chrome.storage.local` is shared across ALL extension contexts (popup, background, content scripts) and is the standard Chrome Extension storage API.

**Theme preview engine** (lines 14-70):

`popup.js` contains its own copy of the 22 theme definitions (simplified — just `bg`, `chrome`, `text`, `string`, `keyword`, `func`, `dots`). The `updatePreview(themeName)` function directly manipulates DOM styles:

```javascript
function updatePreview(themeName) {
  if (themeName === 'random') {
    const keys = Object.keys(THEMES);
    themeName = keys[Math.floor(Math.random() * keys.length)];
  }
  const theme = THEMES[themeName];
  document.getElementById('previewHeader').style.backgroundColor = theme.chrome;
  document.getElementById('previewBody').style.backgroundColor = theme.bg;
  document.getElementById('previewBody').style.color = theme.text;
  // Apply dot colors, keyword/function/string colors to preview spans
}
```

The preview shows a tiny 3-line code snippet (`function hello() { console.log("Codeship!"); }`) with the selected theme's colors applied to each token — giving the user instant visual feedback.

**Report Issue system** (lines 83-148):

1. **Toggle**: The "Report Issue" button shows/hides the form container with `display: none/flex`.
2. **Submit flow**:
   - Disables the submit button and shows "Submitting...".
   - Fetches console logs from `background.js` via `chrome.runtime.sendMessage({ type: "GET_CONSOLE_LOGS" })`.
   - Creates an `AbortController` with a 10-second timeout (`setTimeout(() => controller.abort(), 10000)`).
   - POSTs to `https://codeship-bay.vercel.app/api/report` with `{ type, description, consoleLogs: logs.join('\n'), source: 'extension' }`.
   - Shows success/error status in a colored div.

**Debug Logs button** (lines 150-164):

```javascript
logBtn.addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: "GET_CONSOLE_LOGS" }, (res) => {
    if (res && res.logs) {
      navigator.clipboard.writeText(JSON.stringify(res.logs, null, 2))
        .then(() => alert("Logs copied to clipboard!"))
        .catch(err => alert("Failed to copy logs: " + err));
    }
  });
});
```

---

### File 10: `html2canvas.min.js` — Third-Party Dependency (198KB)

The minified `html2canvas` library. This is the only external dependency in the extension. It traverses the DOM tree of `#exportStage`, reads computed styles for every element, and paints them onto an HTML5 `<canvas>` element — effectively "screenshotting" a DOM subtree without any browser screenshot APIs.

**Why bundled as a file and not via npm**: Chrome Extensions don't have a build step by default. There's no webpack, no bundler — the files are loaded as-is. Including the minified JS directly is the standard approach for MV3 extensions without a build pipeline.

---

### Why No Build Step / No React / No Bundler?

I made a deliberate architectural decision to keep the extension as **zero-build vanilla JavaScript**:

1. **No bundler complexity**: No webpack/vite/rollup config to maintain. Files are loaded directly by Chrome.
2. **Instant development**: Change a file, reload the extension in `chrome://extensions` — done. No compile step.
3. **Tiny footprint**: The entire extension (excluding `html2canvas.min.js`) is ~87KB of human-readable code. React alone would be 130KB+ minified.
4. **Popup is transient**: The popup destroys itself on close. React's virtual DOM reconciliation, hydration, and state management are pure overhead for a UI that rebuilds from scratch every time.
5. **Debugging simplicity**: When something breaks, I read the actual source code in DevTools — no source maps, no transpiled output, no minified variable names.

---

## Frontend Architecture

### Root Layout (`src/app/layout.tsx`)
- Google Fonts: **Inter** and **Space Grotesk** loaded via `next/font/google`.
- Background effects: Animated gradient orbs (`.orb-1`, `.orb-2`, `.orb-3`) and a noise overlay for a premium glassmorphic feel.
- **Providers**: Wraps the app in a NextAuth `SessionProvider` (via `Providers.tsx`).
- **Preloader**: A loading animation on initial page load.
- **ReportIssue**: A floating bug report button available on every page.

### Key Components
| Component | Purpose |
|-----------|---------|
| `Navbar.tsx` | Top navigation bar |
| `SolutionGrid.tsx` | Displays synced LeetCode solutions in a grid layout |
| `FAQ.tsx` | Frequently asked questions section |
| `Testimonials.tsx` | User testimonials carousel |
| `ShareExperience.tsx` | Form for users to share their experience |
| `InstallModal.tsx` | Extension installation instructions modal |
| `Preloader.tsx` | Page load animation |
| `ThemeToggle.tsx` | Light/dark theme switcher |
| `TextShimmer.tsx` | Animated text shimmer effect |
| `WelcomeToast.tsx` | Welcome notification for new users |

### Routing
| Route | Purpose |
|-------|---------|
| `/` | Landing page (public) |
| `/login` | OAuth sign-in page |
| `/signup` | Rewrites to `/login` via `next.config.ts` |
| `/dashboard` | Protected dashboard showing synced submissions |
| `/settings` | Protected page for configuring target repo, social connections |
| `/docs` | Documentation page |

### `next.config.ts`
Contains a URL rewrite: `/signup` → `/login`, providing a single authentication page under two URLs for marketing flexibility.

---

## Recruiter-Ready Deep Dive Q&A

### 1. "How do you capture the code from LeetCode without breaking when their UI updates?"

**What I built**: An injected script (`chrome-extension/inject.js`) that hooks into the browser's native `window.fetch` at the network level rather than scraping the DOM.

**How it works line-by-line**:
- Line 6: I store a reference to the original `window.fetch` before overriding it: `const originalFetch = window.fetch;`
- Lines 9-68: My custom `window.fetch` function wraps every network request. For each request, it checks two URL patterns:
  1. If the URL contains `/submit/` and the method is `POST`, it parses the JSON request body and extracts `typed_code`, `lang`, and `question_id` — the exact payload LeetCode itself sends to its backend. It stores this in `lastSubmission`.
  2. If the URL contains `/check/` (LeetCode's submission status polling endpoint), it **clones** the response (line 36: `const clone = response.clone()`) so LeetCode's own `.json()` call isn't consumed, reads the clone's JSON, and checks for `state === "SUCCESS" && status_msg === "Accepted"`.
- Lines 48-58: When accepted, I extract the problem title from the URL pathname using a regex (`/problems/([^/]+)/`), format it to Title Case, and fire a `window.postMessage` with the complete payload.
- The guard `window.__CODESHIP_INJECTED` (line 3) prevents duplicate injection if `content.js` runs more than once.

**Why this approach is robust**: DOM scraping would break every time LeetCode changes a CSS class name or restructures their HTML. My approach intercepts the same GraphQL payloads that LeetCode's own frontend relies on — if those change, LeetCode itself would break. This makes the extension's capture logic as stable as LeetCode's own API contract.

---

### 2. "Generating images in Manifest V3 is notoriously difficult — how did you solve it?"

**The constraint**: Chrome MV3 replaced persistent background pages with Service Workers. Service Workers have **zero DOM access** — no `document`, no `window.document`, no `HTMLCanvasElement`. Libraries like `html2canvas` literally cannot function without a DOM.

**What I built**: A three-file pipeline:
1. **`background.js` (lines 108-131)** — The `setupOffscreenDocument()` function uses `chrome.runtime.getContexts()` to check if an offscreen document already exists. If not, it calls `chrome.offscreen.createDocument({ url: 'offscreen.html', reasons: ['DOM_PARSER'] })`. A global `creating` promise prevents a race condition where two simultaneous submissions try to create the document at the same time.
2. **`offscreen.html` (19KB)** — This is a fully self-contained code snapshot generator with its own syntax highlighting engine, 22 color themes, macOS-style window chrome, and font rendering. It exposes a `window.renderCanvas(scale)` function that uses `html2canvas` to capture the rendered preview element at 3x resolution.
3. **`offscreen.js` (lines 12-59)** — Listens for `GENERATE_IMAGE` messages. It programmatically sets the code, language, and filename on the offscreen document's hidden form elements (using `dispatchEvent(new Event('input'))` to trigger the document's internal state updates), selects the user's preferred theme (or randomizes), waits 500ms for fonts to render, then calls `window.renderCanvas(3)` and returns `canvas.toDataURL('image/png')`.

**The result**: High-quality, themed code snapshot images are generated entirely within the browser, without any external rendering service, and without touching the user's active tab.

---

### 3. "What happens if the user's internet drops or your backend is down?"

**What I built**: A durable retry queue in `chrome-extension/background.js` using `chrome.storage.local` (which persists across browser restarts) and `chrome.alarms` (which survive Service Worker termination).

**The exact mechanism**:
1. When a `fetch` to the API fails (network error or non-OK HTTP status), `enqueueSubmission(payload)` (lines 94-106) pushes `{ payload, retries: 0, lastAttempt: Date.now() }` into the `retryQueue` array in `chrome.storage.local`, then creates a Chrome Alarm named `"codeship-retry-alarm"` with a 1-minute delay.
2. When the alarm fires, `processQueue()` (lines 44-92) runs. For each queued item, it calculates the backoff window: `60000 * Math.pow(2, item.retries)` — yielding delays of 1 min, 2 min, 4 min, 8 min, 16 min.
3. If `Date.now() - item.lastAttempt < backoffTime`, the item is skipped for this cycle and kept in the queue.
4. If the retry succeeds, the item is removed from the queue.
5. If the retry fails and `retries < MAX_RETRIES (5)`, the item stays in the queue with an incremented retry count.
6. If `retries >= 5`, the item is dropped (after ~31 minutes of total retry time).
7. After processing, the updated queue is saved back to `chrome.storage.local`. If items remain, a new alarm is created.

**Why this works**: `chrome.storage.local` survives browser restarts and Service Worker terminations. `chrome.alarms` are persisted by Chrome and will wake up the Service Worker when they fire, even if it was terminated due to inactivity. This means a user can close their laptop, reopen it 30 minutes later, and the queued submissions will still be retried.

---

### 4. "Walk me through the complete authentication flow — how is it secure?"

**Design principle**: The Chrome Extension **never** sees, handles, or stores any OAuth tokens. All sensitive token management happens server-side.

**The flow**:
1. **User logs in via the web app** (`/login`): The Next.js frontend calls NextAuth's `signIn("github")` or `signIn("linkedin")`, which redirects to the provider's OAuth consent screen.
2. **OAuth callback** (`/api/auth/[...nextauth]`): NextAuth handles the callback, exchanges the authorization code for an `access_token` and `refresh_token`, and the **PrismaAdapter** stores these encrypted tokens in the `Account` table of the PostgreSQL database on Neon DB.
3. **Session cookie**: NextAuth sets an HTTP-only, `Secure`, `SameSite: none` session cookie on the browser. This cookie is configured in `src/lib/auth.ts` (lines 12-22). The `SameSite: none` is critical — it allows the cookie to be sent in cross-origin requests from the `chrome-extension://` origin to the `https://codeship-bay.vercel.app` API.
4. **Extension makes API calls**: When `background.js` sends `fetch(API_URL, { credentials: "include" })`, the browser automatically attaches the session cookie (because `codeship-bay.vercel.app` is listed in `host_permissions` in `manifest.json`).
5. **Backend validates the session**: The API route calls `getServerSession(authOptions)`, which reads the session cookie, looks up the session in the database, and resolves to the authenticated user.
6. **Backend retrieves the GitHub token**: The API route queries `prisma.user.findUnique({ include: { accounts: true } })`, finds the GitHub account, and uses `account.access_token` to push code to GitHub.

**Token refresh**: The `signIn` callback in `auth.ts` (lines 49-70) updates the stored tokens every time the user re-authenticates, ensuring the database always has valid credentials even after token rotation.

**Why this is secure**: The extension is a thin client. It has no access to GitHub tokens, LinkedIn tokens, or any OAuth secrets. Even if the extension's source code were compromised or a malicious extension impersonated it, it couldn't extract tokens — they exist only in the server-side database.

---

### 5. "How does the backend handle the GitHub push? What API does it use?"

**What I built**: The `pushToGitHub()` function in `src/app/api/submissions/route.ts` (lines 38-72) performs an **upsert** via the GitHub Contents API.

**The exact steps**:
1. **Clean the repo path**: Strips `https://github.com/` prefix and trailing slashes from the user's `targetRepo` setting.
2. **GET existing file SHA**: Calls `GET https://api.github.com/repos/{owner}/{repo}/contents/{path}` with `Authorization: Bearer {token}`. If the file exists (status 200), extracts the `sha` — GitHub requires this for updates to prevent conflicts.
3. **PUT the file**: Calls `PUT` on the same URL with a JSON body containing `{ message, content: Buffer.from(content).toString("base64"), sha }`. If `sha` is `undefined` (new file), GitHub creates it. If `sha` is present, GitHub updates it.

**What gets pushed per submission**:
1. `problems/{titleSlug}/solution.{ext}` — The raw code file. Extension is determined by a language-to-extension map (lines 28-35): Python→`.py`, JavaScript→`.js`, TypeScript→`.ts`, Java→`.java`, C++→`.cpp`, etc.
2. `problems/{titleSlug}/README.md` — The full problem description (HTML) fetched from LeetCode's GraphQL API, with a color-coded difficulty badge.
3. `README.md` (root) — An auto-generated stats dashboard showing total problems solved, total submissions, and languages used. This is regenerated after every push.

---

### 6. "How does the LinkedIn social broadcasting work?"

**What I built**: An automated posting pipeline in `src/app/api/submissions/route.ts` (lines 209-326) that posts to LinkedIn with an attached code snapshot image.

**The flow**:
1. **Check eligibility**: Only triggers if `user.autoLinkedIn === true` AND a LinkedIn OAuth account with a valid `access_token` exists.
2. **Generate post text**: Selects from 4 pre-written post templates. The user can choose a specific style (0-3) or "random" via `linkedInStyle` from the extension popup. Templates include the problem title, language, runtime/memory stats, and a direct GitHub link to the solution file.
3. **Image handling**: The image is either the Base64 PNG generated by the extension's offscreen document, or a server-side fallback generated via the `/api/og` Edge Function using `@vercel/og`.
4. **LinkedIn UGC API (3-step image upload)**:
   - **Step 1 — Register Upload**: POST to `https://api.linkedin.com/v2/assets?action=registerUpload` with `recipes: ["urn:li:digitalmediaRecipe:feedshare-image"]` and the user's `urn:li:person:{providerAccountId}` as owner. Response contains an `uploadUrl` and an `asset` URN.
   - **Step 2 — Upload Image**: PUT the raw PNG `Buffer` to the `uploadUrl` with `Content-Type: image/png`.
   - **Step 3 — Create Post**: POST to `https://api.linkedin.com/v2/ugcPosts` with `shareMediaCategory: "IMAGE"`, the post text in `shareCommentary`, and the uploaded `asset` URN in the `media` array. Visibility is set to `PUBLIC`.

---

### 7. "Why Prisma and PostgreSQL instead of MongoDB or another NoSQL database?"

**The reasoning**: Codeship's data model is inherently **relational**. Here are the actual relationships defined in `schema.prisma`:

- A `User` has many `Account` records (one per OAuth provider — GitHub, LinkedIn). These are linked by `userId` with `onDelete: Cascade`.
- A `User` has many `Session` records.
- A `User` has many `Submission` records (their synced LeetCode history).
- An `Account` has a compound unique constraint on `[provider, providerAccountId]` — essential for NextAuth's upsert logic.

These relationships would require manual denormalization and consistency management in MongoDB. With PostgreSQL + Prisma:
- **Type safety**: `prisma generate` auto-generates TypeScript types from the schema. Every database query is statically typed — if I query `user.accounts`, TypeScript knows the exact shape of each account.
- **Referential integrity**: `onDelete: Cascade` ensures deleting a user automatically cleans up their accounts, sessions, and submissions. In MongoDB, this would require manual cleanup logic.
- **Complex queries**: The submissions route does `findUnique` with nested `include: { accounts: true, submissions: true }` — a single query that JOINs across three tables. In MongoDB, this would require multiple queries or an aggregation pipeline.

---

### 8. "How does CORS work between the Chrome Extension and the Next.js backend?"

**The two-sided configuration**:

**Server side** (`src/app/api/submissions/route.ts`, lines 7-18):
```typescript
const getCorsHeaders = (req: Request) => {
  const origin = req.headers.get("origin") || "*";
  const headers = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
  };
  if (origin !== "*") {
    headers["Access-Control-Allow-Credentials"] = "true";
  }
  return headers;
};
```
The origin is dynamically reflected (not hardcoded to `*`) because `Access-Control-Allow-Credentials: "true"` is required for cookie-based auth — and browsers reject `*` with credentials. The `OPTIONS` handler returns these headers with `204 No Content` for preflight requests.

**Extension side** (`manifest.json`, lines 13-17):
```json
"host_permissions": [
  "https://leetcode.com/*",
  "http://localhost:3000/*",
  "https://codeship-bay.vercel.app/*"
]
```
This declares which origins the extension is permitted to make cross-origin requests to. Without this, Chrome would block the requests before they even reach the CORS headers.

**Extension fetch call** (`background.js`, line 185):
```javascript
fetch(API_URL, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "include",  // ← sends the session cookie
  body: JSON.stringify(finalPayload)
})
```
The `credentials: "include"` is what triggers the browser to attach cookies cross-origin.

---

### 9. "How do you manage state in the Chrome Extension popup without React or a state library?"

**What I built**: A vanilla JavaScript state management pattern in `chrome-extension/popup.js` using `chrome.storage.local` as the persistent store.

**The pattern**:
1. **On popup open** (`DOMContentLoaded`): Read current values from `chrome.storage.local`:
   ```javascript
   chrome.storage.local.get(['linkedInStyle'], (result) => {
     postStyleSelect.value = result.linkedInStyle || 'random';
   });
   ```
2. **On user interaction** (dropdown change): Immediately persist to storage AND update the UI:
   ```javascript
   postStyleSelect.addEventListener('change', (e) => {
     chrome.storage.local.set({ linkedInStyle: e.target.value });
   });
   ```
3. **Theme preview**: The `updatePreview(themeName)` function (lines 39-70) directly manipulates DOM element styles (`document.getElementById('previewBody').style.backgroundColor = theme.bg`) to render a live preview of the selected code theme.

**Why no React**: The popup is a transient document — Chrome destroys it entirely when the popup closes and rebuilds it from scratch when reopened. React's virtual DOM, reconciliation, and hydration would be pure overhead. The entire popup.js is 166 lines of vanilla JS that loads instantly.

---

### 10. "How does the idempotency check work? How do you prevent duplicate submissions?"

**What I built**: A SHA-256 content hash in `src/app/api/submissions/route.ts` (lines 113-125).

**The exact code**:
```typescript
const codeHash = crypto.createHash("sha256").update(code + titleSlug).digest("hex");
const existing = await prisma.submission.findFirst({
  where: { userId: user.id, codeHash }
});

if (existing) {
  return NextResponse.json(
    { success: true, message: "Duplicate submission skipped." },
    { headers: getCorsHeaders(req) }
  );
}
```

**Why `code + titleSlug`**: Hashing just the code would cause false positives if the same code solves two different problems (unlikely but possible). Combining the code with the problem's URL slug ensures uniqueness per problem. The hash is stored in the `Submission.codeHash` column and indexed for fast lookups.

---

### 11. "Tell me about the OG image generation fallback on the server side."

**What I built**: An Edge Function at `src/app/api/og/route.tsx` using `@vercel/og` (Vercel's Edge-optimized image generation library based on Satori).

**How it works**:
- Runs on Vercel's Edge Runtime (not Node.js) for ultra-low latency.
- Accepts `code`, `lang`, and `title` as query parameters.
- Renders a JSX template that looks like a macOS code editor window: GitHub Dark background (`#0d1117`), traffic light dots, language label, title, the first 14 lines of code in a monospace font, and a green "Accepted" badge.
- Returns a 1200×630 PNG image — the standard Open Graph image dimensions.

This is used as a fallback when the extension's offscreen image generation fails (e.g., if the user has disabled the offscreen API or the extension couldn't render in time). The submissions route checks: if `base64Image` exists in the payload, use it; otherwise, call the OG endpoint.

---

### 12. "How does the Service Worker capture and expose its console logs for debugging?"

**What I built**: A log capture layer in `chrome-extension/background.js` (lines 5-34).

```javascript
const MAX_LOGS = 50;
const backgroundLogs = [];

function captureLog(level, args) {
  const message = args.map(arg =>
    typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
  ).join(' ');
  backgroundLogs.push(`[${new Date().toISOString()}] [${level.toUpperCase()}] ${message}`);
  if (backgroundLogs.length > MAX_LOGS) backgroundLogs.shift();
}

const originalLog = console.log;
console.log = function(...args) {
  captureLog('log', args);
  originalLog.apply(console, args);
};
```

**Why this exists**: Service Workers don't have persistent DevTools. If a user reports "my submissions aren't syncing," I'd normally have no way to see what happened. This system captures the last 50 log entries (with ISO timestamps and log levels) in an in-memory ring buffer. The popup can request them via `chrome.runtime.sendMessage({ type: "GET_CONSOLE_LOGS" })`, and the Report Issue form automatically attaches them to bug reports sent to the `/api/report` endpoint. This gives me remote debugging capability without any external logging infrastructure.

---

### 13. "How does the Prisma driver adapter setup with Neon DB work, and why use it?"

**What I built**: A custom Prisma client initialization in `src/lib/db.ts` using the `@prisma/adapter-pg` driver adapter with a `pg.Pool`.

**Why a driver adapter instead of default Prisma**: By default, Prisma uses its own query engine binary. The `@prisma/adapter-pg` driver adapter bypasses this and uses the `pg` package directly. Benefits:
1. **Smaller serverless bundle**: No need to ship the Prisma query engine binary in the Vercel deployment.
2. **Better Neon compatibility**: Neon's connection pooler (`-pooler` in the hostname) works best with standard `pg` pool connections.
3. **SSL handling**: The `uselibpqcompat=true` parameter (line 9) resolves a specific Node Postgres v9 channel binding security warning that occurs with Neon's pooled connections.

The singleton pattern (lines 15-19) ensures only one `PrismaClient` and `Pool` instance exist globally, preventing connection exhaustion during Next.js hot reloads.

---

### 14. "What deployment infrastructure does this run on?"

- **Web App + API**: Deployed on **Vercel** as a Next.js serverless application. Each API route runs as an isolated serverless function. The OG image endpoint runs on Vercel's Edge Runtime.
- **Database**: **Neon DB** — a serverless PostgreSQL platform with automatic connection pooling via their PgBouncer-based pooler. The connection string uses the `-pooler` subdomain for optimized serverless connections.
- **Extension**: Distributed as a Chrome Extension (MV3). A `zip-extension` npm script (`package.json` line 11) compresses the `chrome-extension/` folder into `public/codeship-extension.zip` for download from the web app.
- **Domain**: The production URL is `https://codeship-bay.vercel.app`.

---

### 15. "How does the `content.js` toast notification system work?"

**What I built**: A custom toast notification system in `chrome-extension/content.js` (lines 5-76) that provides visual feedback directly on the LeetCode page.

**Key implementation details**:
- **Glassmorphic design**: `background: rgba(18, 18, 18, 0.85)` with `backdropFilter: blur(12px)` and a subtle border (`rgba(255,255,255,0.06)`).
- **Entrance animation**: Toast starts with `transform: translateY(100px) scale(0.95); opacity: 0` and transitions to natural position after 50ms using `cubic-bezier(0.16, 1, 0.3, 1)` easing (an "overshoot" curve for a satisfying pop-in).
- **Three states**: `syncing` (spinning loader SVG), `success` (green checkmark), `error` (red X). Each state has its own inline SVG icon.
- **Auto-dismiss**: Non-syncing toasts auto-remove after 5 seconds with a slide-down exit animation.
- **Singleton pattern**: `document.getElementById("codeship-toast")` removes any existing toast before creating a new one, preventing toast stacking.
- **CSS injection**: A `@keyframes spin` animation is injected into the page's `<head>` once (guarded by checking for `#codeship-styles`).

---

### 16. "What's in the `src/utils/supabase/` folder? Are you using Supabase?"

**No, the project does NOT use Supabase for database access**. The `src/utils/supabase/client.ts` and `src/utils/supabase/server.ts` files are **leftover boilerplate** from the initial project scaffolding (when the app was first created using `create-next-app` with the Supabase starter template). They contain placeholder connection strings (`https://placeholder-project.supabase.co`).

All actual database access goes through **Prisma** (`src/lib/db.ts`) connecting to **Neon DB**. The Supabase SDK packages (`@supabase/ssr`, `@supabase/supabase-js`) remain in `package.json` as unused dependencies. No route or component imports or uses the Supabase client — every database operation in the codebase uses `import prisma from "@/lib/db"`.

---

## Challenges Faced & How I Conquered Them

### Challenge 1: "How do I capture LeetCode solutions without DOM scraping?"

**The Problem**: I needed to capture the user's code, language, and problem title whenever they got an "Accepted" verdict on LeetCode. The obvious approach — DOM scraping (reading text from HTML elements using `querySelector`) — is fragile. LeetCode is a React SPA that changes its class names, component structure, and DOM layout frequently. Any scraping solution would break every few weeks.

**The Wall I Hit**: I first tried scraping the code editor and result panels using CSS selectors. It worked for about a day, then LeetCode pushed a UI update and the selectors broke. I realized I needed something that wouldn't break when the UI changes.

**How I Conquered It**: I shifted to **network-level interception**. Instead of reading the DOM, I override `window.fetch` in `inject.js` to intercept the exact same API payloads that LeetCode's own frontend sends and receives. When the user submits code, LeetCode sends a `POST /submit/` with the code — I capture that. When the judge returns "Accepted," LeetCode polls `GET /check/` — I read the response clone. This approach is **as stable as LeetCode's own API contract** — if those endpoints change, LeetCode itself would break.

**Key Trick**: `response.clone()` — the `Response` body is a stream that can only be consumed once. I clone it before reading so LeetCode's own `.json()` call still works normally.

---

### Challenge 2: "Manifest V3 Service Workers have NO DOM — how do I generate images?"

**The Problem**: I wanted to generate beautiful, themed code snapshot images to attach to LinkedIn posts. Libraries like `html2canvas` need a DOM (`document`, `HTMLCanvasElement`, etc.). But Chrome's Manifest V3 uses Service Workers as the background script, and Service Workers have **zero DOM access**.

**The Wall I Hit**: I first tried using `OffscreenCanvas` (a Service Worker-compatible canvas API), but it doesn't support HTML rendering — only raw pixel/WebGL operations. I also explored server-side rendering via `@vercel/og`, but the images looked basic and I wanted the full 22-theme code editor look.

**How I Conquered It**: I discovered Chrome's `chrome.offscreen` API, which lets you create a hidden HTML document with full DOM access. I built `offscreen.html` as a **complete, self-contained code-to-image application** (481 lines of HTML + 761 lines of JS) with its own custom syntax highlighting engine, 22 editor themes, typography controls, and background system. The `background.js` Service Worker creates this document via `chrome.offscreen.createDocument()`, sends a message with the code/theme/language, and `offscreen.js` programmatically drives the UI (dispatching real DOM events) and captures the result via `html2canvas`.

**Key Trick**: A `creating` promise mutex prevents a race condition where two simultaneous submissions both try to create the offscreen document (Chrome only allows one at a time).

---

### Challenge 3: "Cross-origin cookies between `chrome-extension://` and `https://` don't work by default"

**The Problem**: The Chrome Extension needs to authenticate with the Next.js backend API. The user logs in via the web app and gets a session cookie. But when `background.js` makes a `fetch()` to `https://codeship-bay.vercel.app/api/submissions`, the browser doesn't send the cookie — because the request originates from a `chrome-extension://` origin, which is a completely different origin.

**The Wall I Hit**: Even with `credentials: "include"` on the fetch call, the cookies weren't being sent. The API was returning 401 Unauthorized. I spent hours debugging cookie attributes, CORS headers, and Chrome Extension permissions.

**How I Conquered It**: Three things had to be configured together:
1. **`SameSite: 'none'` + `Secure: true`** on the session cookie in `src/lib/auth.ts`. `SameSite: 'none'` tells the browser "send this cookie on cross-origin requests." `Secure: true` is required by browsers whenever `SameSite` is `none`.
2. **`host_permissions`** in `manifest.json` must include `https://codeship-bay.vercel.app/*`. Without this, Chrome blocks the extension from making cross-origin requests to that domain entirely — CORS headers don't even matter.
3. **Dynamic CORS origin reflection** in the API route. I can't use `Access-Control-Allow-Origin: *` with `Access-Control-Allow-Credentials: true` — browsers reject this combination. Instead, I read the `Origin` header from the request and reflect it back: `"Access-Control-Allow-Origin": origin`.

All three pieces must be correct simultaneously. Missing any one of them = 401 Unauthorized or CORS errors.

---

### Challenge 4: "What if the user's internet drops or my backend is down mid-submission?"

**The Problem**: The user solves a LeetCode problem. The extension captures it. But the `fetch()` to my API fails — maybe the user is on a plane, their WiFi dropped, or Vercel is having an outage. Without handling this, the submission is silently lost forever.

**The Wall I Hit**: Service Workers are terminated by Chrome after ~30 seconds of inactivity. I can't just `setTimeout` to retry in 5 minutes — the Service Worker will be dead by then. `setInterval` also dies. Even `in-memory arrays` are wiped when the Service Worker terminates.

**How I Conquered It**: I built a **persistent retry queue** using two Chrome APIs that survive Service Worker termination:
- **`chrome.storage.local`**: Stores the retry queue array. Persists across Service Worker restarts AND browser restarts.
- **`chrome.alarms`**: Schedules wake-up calls. Chrome persists alarms and will **restart the Service Worker** to fire them.

When a submission fails, `enqueueSubmission()` saves it to `chrome.storage.local` and sets a 1-minute alarm. When the alarm fires, `processQueue()` retries with **exponential backoff**: 1 min → 2 min → 4 min → 8 min → 16 min → drop (after 5 retries / ~31 min total). The user can close their laptop, reopen it hours later, and queued submissions will still be retried.

---

### Challenge 5: "Duplicate submissions from SPA navigation and double-clicks"

**The Problem**: LeetCode is a Single Page Application. When the user navigates between problems, Chrome may re-inject `content.js`, which re-injects `inject.js`. Now there are TWO `window.fetch` overrides stacked on top of each other — both intercepting the same API calls, both firing `window.postMessage`, resulting in duplicate submissions.

**The Wall I Hit**: I was seeing double entries in the GitHub repository — two identical commits for the same solution, seconds apart.

**How I Conquered It**: Two-layer deduplication:
1. **Client-side** (`inject.js`, line 3): `if (!window.__CODESHIP_INJECTED) { window.__CODESHIP_INJECTED = true; ... }` — a global boolean flag prevents stacking multiple fetch overrides. Even if `content.js` runs 10 times, only the first `inject.js` execution hooks `window.fetch`.
2. **Server-side** (`src/app/api/submissions/route.ts`, lines 113-125): A SHA-256 hash of `code + titleSlug` is computed and checked against the `Submission.codeHash` column. If a matching hash exists for that user, the API returns `{ success: true, message: "Duplicate submission skipped." }` without doing any work. This catches duplicates even across browser sessions.

---

### Challenge 6: "Building a syntax highlighter from scratch in 200 lines"

**The Problem**: I needed syntax highlighting for the code snapshot images. The obvious choice would be Prism.js or Highlight.js, but both have issues: they're heavy (50-100KB+), require separate CSS theme files, and would need a build step to bundle properly with the extension.

**The Wall I Hit**: Prism.js worked initially, but its CSS themes conflicted with my inline styling approach, and loading it in the offscreen document added noticeable delay. I also needed 22 custom themes that matched my exact color specifications — not Prism's predefined palettes.

**How I Conquered It**: I wrote my own tokenizer from scratch in `offscreen_core.js` (lines 178-384). It's a character-by-character scanner (~200 lines) that handles:
- Line and block comments (configurable per language — `//` vs `#` vs `--`)
- String literals with escape handling (`"`, `'`, backticks)
- Number literals (integers, hex `0x`, floats, underscores)
- Smart identifier classification: keywords (from a per-language keyword set) → function calls (followed by `(`) → class names (starts with uppercase) → plain text
- Three specialized parsers: `tokenizeGeneric()` for C-like/Python-like languages, `tokenizeCss()` for CSS-aware highlighting, and `tokenizeHtml()` for HTML tag/attribute parsing
- 16 supported languages with individual keyword configurations

Each token gets a type (`keyword`, `string`, `func`, `comment`, etc.) mapped to a theme color. The result is inline `<span style="color:...">` HTML — no external CSS, no class names, just pure inline styles that render identically in any context.

---

### Challenge 7: "LinkedIn's image upload API requires 3 separate API calls"

**The Problem**: Posting an image to LinkedIn isn't a simple `multipart/form-data` upload like most APIs. LinkedIn's UGC (User Generated Content) API requires a **3-step handshake**.

**The Wall I Hit**: LinkedIn's API documentation is notoriously sparse and inconsistent. The UGC API is being deprecated in favor of the Community Management API, but the newer API requires different scopes that aren't available for self-serve apps. Getting the 3-step flow working with the correct headers, URNs, and content types took significant trial and error.

**How I Conquered It**: The exact 3-step flow I implemented in `src/app/api/submissions/route.ts` (lines 209-326):
1. **Register Upload**: POST to `https://api.linkedin.com/v2/assets?action=registerUpload` with `recipes: ["urn:li:digitalmediaRecipe:feedshare-image"]` and the user's `urn:li:person:{providerAccountId}` as owner. The response contains an `uploadUrl` (a pre-signed S3-like URL) and an `asset` URN.
2. **Upload Binary**: PUT the raw PNG `Buffer` directly to the `uploadUrl` with `Content-Type: image/png`. No JSON wrapping, no Base64 — just raw bytes.
3. **Create Post**: POST to `https://api.linkedin.com/v2/ugcPosts` with the post text in `shareCommentary`, the `asset` URN in the `media` array, and `shareMediaCategory: "IMAGE"`.

Each step must succeed before the next can begin, and the `asset` URN from step 1 must be used in step 3. If any step fails, the entire post attempt fails gracefully without leaving orphaned uploads.

---

### Challenge 8: "Neon DB connection pooling with Prisma on Vercel serverless"

**The Problem**: Vercel serverless functions are stateless — each invocation may create a new connection to the database. Neon DB has connection limits. Without connection pooling, high traffic would exhaust the connection pool and crash the app with `too many clients` errors.

**The Wall I Hit**: Prisma's default query engine opens a direct TCP connection per `PrismaClient` instance. On Vercel, where each function invocation could create a new instance, this quickly exceeded Neon's connection limit (even with their pooler).

**How I Conquered It**: Two strategies working together:
1. **Neon's PgBouncer pooler**: The connection string uses the `-pooler` subdomain (`ep-xxx-pooler.us-east-2.aws.neon.tech`), which routes connections through Neon's built-in PgBouncer proxy. This multiplexes many app connections over fewer database connections.
2. **Prisma's `@prisma/adapter-pg` driver adapter** (`src/lib/db.ts`): Instead of Prisma's default query engine binary, I use the `pg` package directly via the adapter. This gives better compatibility with Neon's pooler and avoids the binary's overhead.
3. **Singleton pattern**: A `globalThis.__prisma` check ensures only one `PrismaClient` and `pg.Pool` instance exist globally, preventing connection exhaustion during Next.js hot reloads in development.
4. **`uselibpqcompat=true`**: This URL parameter in the connection string resolves a specific Node Postgres v9 SCRAM-SHA-256 channel binding security warning that occurs with Neon's pooled connections.

---

### Challenge 9: "Making the extension's toast notification look good on LeetCode's page"

**The Problem**: I wanted to show the user a toast notification ("Pushing to GitHub...", "Success!", "Failed") directly on the LeetCode page. But content scripts' CSS can be overridden by the host page's styles. LeetCode uses its own design system with aggressive CSS resets and high-specificity selectors.

**The Wall I Hit**: My first version used CSS classes and a separate stylesheet. LeetCode's styles overrode my font sizes, colors, and even `display` properties. The toast looked broken.

**How I Conquered It**: I went **100% inline styles** — every single CSS property is set directly on each DOM element via `element.style.xxx`. This gives maximum specificity and can't be overridden by LeetCode's stylesheets. I also used a glassmorphic design with:
- `position: fixed; bottom: 24px; right: 24px; z-index: 2147483647` (max z-index)
- `backdrop-filter: blur(12px)` for the frosted glass effect
- `cubic-bezier(0.16, 1, 0.3, 1)` spring easing for entrance animations
- Inline SVG icons for the three states (syncing spinner, success check, error X) — no icon library needed
- `@keyframes spin` injected once into `<head>` with a guard check

The toast works identically regardless of LeetCode's theme (light/dark) or any UI updates they push.

---

### Challenge 10: "Debugging a Service Worker that Chrome kills every 30 seconds"

**The Problem**: Chrome terminates MV3 Service Workers after ~30 seconds of inactivity. There's no persistent DevTools window — you can't just leave the console open and watch logs. When something goes wrong during a submission (which is an async multi-step process), the logs are gone by the time you check.

**The Wall I Hit**: A user reported "submissions aren't syncing." I had no way to see what happened — the Service Worker was long dead, and even if I opened DevTools, it would start a fresh instance with empty logs.

**How I Conquered It**: I built a **console log capture system** in `background.js` (lines 5-34). It wraps `console.log`, `console.error`, and `console.warn` to capture every log entry (with ISO timestamps and level labels) into an in-memory ring buffer (capped at 50 entries). These logs are accessible in two ways:
1. **"Copy Debug Logs" button** in the popup — user clicks it, logs are copied to clipboard.
2. **"Report Issue" form** in the popup — automatically attaches the captured logs to the bug report POSTed to `/api/report`.

This gives me remote debugging capability without any external logging infrastructure (no Sentry, no LogRocket). The log buffer is in-memory (not persisted), which is a deliberate trade-off — it captures logs from the current Service Worker session, which is exactly the window that matters for diagnosing active issues.

---


---

## Solution Similarity Analysis & Top-3 Problems Library

Codeship includes a **Community Problem Library** (`/problems` and `/problems/[slug]`) powered by **Solution Similarity Clustering** and **Performance-Based Top-3 Ranking**:

- **Database Models (`prisma/schema.prisma`)**:
  - `Problem`: Tracks `titleSlug`, `title`, `difficulty`, and `totalAccepted` across all synced submissions.
  - `TopSolution`: Stores up to 3 distinct, highest-performing solutions per problem with `normalizedHash`, `similarityCount`, `runtimeMs`, `memoryMb`, `performanceScore`, `code`, `language`, and `authorName`.
- **Similarity & Ranking Engine (`src/lib/similarity.ts`)**:
  1. **Normalization**: Strips single/multi-line comments and normalizes whitespace (`normalizeCode`) to compute a structural `normalizedHash`.
  2. **Jaccard Clustering**: Computes 3-shingle token Jaccard similarity (`computeCodeSimilarity`); solutions with similarity `>= 0.85` increment `similarityCount` on the matching pattern rather than duplicating the Top-3 list.
  3. **Effectiveness Score & Auto-Upgrade**: Computes `performanceScore = 10000 / (runtimeMs + 5) + 1000 / (memoryMb + 1)`. Faster/leaner submissions upgrade an existing cluster or replace Rank #3 when a new distinct pattern scores higher.
- **Dashboard Featured Notification**: When a user's solution is ranked in a problem's Top 3 on `/problems`, `DashboardPage` queries `prisma.topSolution` and displays a highlighted **Featured on Problems Leaderboard** banner in `DashboardClientUI` with direct links to `/problems/[slug]`.

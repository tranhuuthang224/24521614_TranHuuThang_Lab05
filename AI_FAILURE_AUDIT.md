# AI Failure Mode Audit & Engineering Verification Log

**Course:** Web Development — University of Information Technology (UIT - VNUHCM)  
**Instructor:** MSc. Tran Vinh Khiem (Smart Software System Team - S3T)  
**Student:** Trần Hữu Thắng (MSSV: 24521614)  
**Lab Assignment:** Lab 05 — Pure Reducer Architecture, 60fps Reels, Real-Time Streams & Agentic WebMCP

---

## 1. Audit Overview (Slides 18, 21 & 29 — 15% Evaluation Grade)
Per the UIT-S3T Lab 05 evaluation rubric, this log documents LLM-generated hallucinations, legacy API regressions, security vulnerabilities, and the manual S3T production fixes implemented across Exercises 0–3 (`ex1`–`ex3`) and Homeworks 1–3 (`hw1`–`hw3`).

---

## 2. Core Lab 5 AI Hallucinations & Production Engineering Fixes

### Audit 00: Legacy React 3, 6, 7 & 8 Docs Anti-Patterns (`ex1` — Slide 4)
- **Failure Pattern:** AI or legacy snippets introduce `class=` in JSX, mutate `dataset.theme` inside `onClick` with inverted logic, initialize arrays as `useState("")`, and compute pagination inside a secondary `useEffect`.
- **Root Cause:** Imperative DOM habits and pre-React 18 tutorial patterns.
- **Verified Fix:**
  - Enforced `className` everywhere and pure `appReducer` state transitions (`src/context/appReducer.js`).
  - Split `AppStateContext` and `AppDispatchContext` (`src/context/AppProvider.jsx`) so `ThemeToggle.jsx` subscribes solely to `useAppDispatch()` and renders `0` times on page shifts.
  - Derived `filtered`, `totalPages`, and `visibleItems` synchronously via `useMemo` in `EvidenceGrid.jsx` with `key={clip._id}` and `@container` responsive breakpoints.

### Audit 01: The Reactive Loop WebSocket (`useEffect([..., messages])`) (`ex3`/`hw3` — Slide 29 #1)
- **Failure Pattern:** Generating `useEffect(() => { const pusher = new Pusher(...); ... }, [roomId, messages])` without disconnecting on cleanup.
- **Root Cause:** Placing message state arrays inside subscription effect dependencies tears down and reconnects the WebSocket on every incoming message frame.
- **Verified Fix:** Restricted `useRealtimeRoom.js` dependencies strictly to `[roomId, dispatch]` and enforced explicit cleanup (`channel.unbind_all()`, `pusher.unsubscribe()`, `pusher.disconnect()`), maintaining **1 persistent connection** across 20+ messages.

### Audit 02: Deprecated Firebase v8 Namespaces (`ex3`/`hw3` — Slide 29 #2)
- **Failure Pattern:** Generating `firebase.initializeApp()` and `firebase.auth().currentUser` (or `import admin from 'firebase-admin'` accessing `admin.apps.length` directly in ESM v13).
- **Root Cause:** Legacy v8 namespaced training weights and CommonJS-only Firebase Admin snippets.
- **Verified Fix:** Used tree-shakeable Firebase v10+ Modular SDK (`initializeApp`, `getAuth`, `GoogleAuthProvider`, `signInWithPopup`) on the client (`src/lib/firebase.js`) and modular `firebase-admin/app` (`getApps`, `initializeApp`, `cert`) + `firebase-admin/auth` (`getAuth`) in `server/middleware/verifyFirebaseToken.js`.

### Audit 03: Obsolete Mongoose Callbacks & Non-Atomic Counters (`ex2` — Slide 29 #3)
- **Failure Pattern:** Generating `Reel.findById(id, (err, doc) => { doc.likes++; doc.save(); })` or passing `{ useNewUrlParser: true, useUnifiedTopology: true }`.
- **Root Cause:** Pre-Mongoose 8 callback code causing runtime crashes and lost updates under concurrent clicks.
- **Verified Fix:** Typed `endorsements: { type: Number, default: 0, min: 0 }` and executed atomic updates via `EvidenceReel.findByIdAndUpdate(id, { $inc: { endorsements: 1 } }, { new: true, runValidators: true })` inside Express 5 async handlers.

### Audit 04: Dead UI Dependencies & Motion Accessibility Bugs (`ex2` — Slide 29 #4)
- **Failure Pattern:** Recommending `react-ticker`, `@material-ui/core` (MUI v4), `styled-components`, or `phosphor-react`, using `object-fit: fill`, and toggling button text between `"Play"`/`"Pause"` while setting `aria-pressed`.
- **Root Cause:** Outdated React package defaults and contradictory ARIA toggle semantics.
- **Verified Fix:** Used GPU-accelerated CSS `@keyframes marquee` (`translate3d`), `@media (prefers-reduced-motion: reduce)`, static button labels (`Playback`, `Pause Ticker`) paired with `aria-pressed`, `object-fit: cover` with `scroll-snap-type: y mandatory`, CSS Modules, and `lucide-react`.

### Audit 05: Unguarded Autonomous Agent Execution in WebMCP (`ex3`/`hw2` — Slide 29 #5)
- **Failure Pattern:** Registering `navigator.modelContext` mutating tools that execute `POST` writes directly without user confirmation, Zod validation, or unmount `unregisterTool()`.
- **Root Cause:** Treating browser AI tools as unmediated backend RPCs, enabling prompt-injection exploits.
- **Verified Fix:** Enforced `readOnlyHint: true` (100 req/min) on `queryEvidenceTelemetry` and `compareBanTimeline`, added strict Zod validation + prompt-injection regex sanitization + mandatory `await client.requestUserInteraction(...)` before `draftCommunityAppeal` and `sendSupportMessage`, and cleaned up all tools via `unregisterTool()` on unmount.

---

## 3. Homework Capstone Audits (`hw1` – `hw3`)

### Audit 06: Non-Idempotent Petition Counter vs. Distributed Duplicate Votes (`hw1` — Slide 30)
- **Failure Pattern:** AI implements client-only `disabled={clicked}` state on the Endorse button without server-side voter deduplication, allowing repeated `PATCH` replays to inflate petition counts.
- **Verified Fix:** Created `server/models/AppealSignature.js` with compound unique index `{ reelId: 1, voterHash: 1 }` (`{ unique: true }`) where `voterHash = sha256(ip + ':' + voterUid)`. Duplicate requests trigger `E11000` conflict handling and return **HTTP 409 Conflict** with zero `$inc` mutation.

### Audit 07: Unconditional `<dialog>` Display Styling & DOM XSS Sinks (`hw2` — Slide 31)
- **Failure Pattern:** AI styles `<dialog { display: flex }>` unconditionally (making closed native modals remain visible) or renders untrusted agent summaries via `dangerouslySetInnerHTML`.
- **Verified Fix:** Kept `<dialog>` display governed natively by `.showModal()` / `.close()` with `<h1 id="consent-dialog-title">`, `dialog:modal { overscroll-behavior: contain; }`, text-only React rendering, and prompt-injection blocking in `sanitizeUntrustedAgentText()`.

### Audit 08: Cross-Site WebSocket Hijacking (CSWSH) & Token Query Leaks (`hw3` — Slide 32)
- **Failure Pattern:** AI attaches `new WebSocketServer({ server })` without checking `req.headers.origin` or passes `?token=...` in WebSocket query URLs.
- **Verified Fix:** Upgraded `server/index.js` to `new WebSocketServer({ noServer: true })` with explicit `httpServer.on('upgrade')` `Origin` allowlist validation (returning `403 Forbidden` on untrusted origins and `400 Bad Request` if `?token=` is present in query params), plus room-scoped `ALLOWED_CHAT_ROOMS` fanout isolation.

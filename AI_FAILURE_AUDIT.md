# AI Failure Mode Audit & Engineering Verification Log

**Course:** Web Development — University of Information Technology (UIT - VNUHCM)  
**Instructor:** MSc. Tran Vinh Khiem (Smart Software System Team - S3T)  
**Student:** Trần Hữu Thắng (MSSV: 24521614)  
**Lab Assignment:** Lab 05 — Pure Reducer Architecture, 60fps Reels, Real-Time Streams & Agentic WebMCP

---

## 1. Audit Overview (Slide 18 & Slide 29 Requirement)
Per the UIT-S3T Lab 05 evaluation specification, this document tracks LLM-generated hallucinations, legacy API regressions, and the verified S3T production fixes implemented across Exercises 0–3 (Sprints 1–3).

---

## 2. Legacy Doc & Top 5 Lab 5 AI Hallucinations Audited

### Audit 00: Legacy React 3, 6, 7 & 8 Docs Anti-Patterns (Slide 4)
- **Failure Pattern:** AI or legacy starter snippets introduce `class=` instead of `className=` in JSX, invert `dataset.theme` directly inside click handlers, initialize array states as `useState("")`, and duplicate pagination slices inside a secondary `useEffect`.
- **Root Cause:** Outdated tutorial code and imperative DOM habits mixed into React components.
- **Verified Fix:**
  - Enforced `className` everywhere and pure `appReducer` state transitions.
  - Synchronized `document.documentElement.dataset.theme = state.theme` cleanly inside `useEffect(..., [state.theme])` in `AppProvider.jsx`.
  - Split `AppStateContext` and `AppDispatchContext` so dispatch-only components (`ThemeToggle`) never re-render when `currentPage` or `filterTag` updates.
  - Derived `filtered`, `totalPages`, and `visibleItems` synchronously during render via `useMemo` with stable `key={clip._id}`.

### Audit 01: The Reactive Loop WebSocket (`useEffect([..., messages])`) (Slide 29 #1)
- **Failure Pattern:** Generating `useEffect(() => { const pusher = new Pusher(...); ... }, [roomId, messages])` without disconnecting on cleanup.
- **Root Cause:** Including rapidly changing message arrays in the subscription effect dependency list causes complete WebSocket teardown and reconnect on every incoming message frame, leaking sockets and duplicating handlers.
- **Verified Fix:** Restricted `useRealtimeRoom.js` dependencies strictly to `[roomId, dispatch]` and enforced explicit cleanup (`channel.unbind_all()`, `pusher.unsubscribe()`, `pusher.disconnect()`), preserving **1 persistent connection** across 20+ messages.

### Audit 02: Deprecated Firebase v8 Namespaces (Slide 29 #2)
- **Failure Pattern:** Generating `import firebase from 'firebase/app'` and calling `firebase.initializeApp()` or `firebase.auth().currentUser` (and legacy typos such as `freebase`).
- **Root Cause:** Training corpus weight bias toward Firebase v8 (2019–2021) APIs.
- **Verified Fix:** Used tree-shakeable Firebase v10+ Modular SDK imports (`initializeApp` from `firebase/app`, `getAuth`, `GoogleAuthProvider`, `signInWithPopup` from `firebase/auth`) with `import.meta.env.VITE_FIREBASE_*` isolation.

### Audit 03: Obsolete Mongoose Callbacks & Deprecated Connection Flags (Slide 29 #3)
- **Failure Pattern:** Generating `Reel.findById(id, (err, doc) => { doc.likes = ...; doc.save(...) })` or passing `{ useNewUrlParser: true, useUnifiedTopology: true }` to `mongoose.connect()`.
- **Root Cause:** Legacy Mongoose 5/6 patterns that crash at runtime in Mongoose 8+ and create read-modify-write race conditions on counters.
- **Verified Fix:** Used clean `mongoose.connect(process.env.MONGODB_URI)` without removed options, typed `endorsements: { type: Number, default: 0, min: 0 }`, and executed atomic updates via `EvidenceReel.findByIdAndUpdate(id, { $inc: { endorsements: 1 } }, { new: true, runValidators: true })` inside Express 5 async handlers.

### Audit 04: Dead UI Dependencies & Motion Violations (Slide 29 #4)
- **Failure Pattern:** Recommending unmaintained packages like `react-ticker`, `@material-ui/core` (MUI v4), `styled-components`, or `phosphor-react`, and using `object-fit: fill` on vertical videos.
- **Root Cause:** Outdated third-party React ecosystem defaults.
- **Verified Fix:** Replaced dead ticker/UI packages with GPU-accelerated CSS `@keyframes marquee` (`translate3d`), `@media (prefers-reduced-motion: reduce)`, an accessible pause/resume ticker button, `object-fit: cover` with `scroll-snap-type: y mandatory`, CSS Modules, and `lucide-react`.

### Audit 05: Unguarded Autonomous Agent Execution in WebMCP (Slide 29 #5)
- **Failure Pattern:** Registering `navigator.modelContext` mutating tools that execute `POST` requests directly without checking user consent or calling `unregisterTool` on unmount.
- **Root Cause:** Treating browser AI tool handlers as headless RPC endpoints rather than user-mediated browser actions, opening prompt-injection attack vectors.
- **Verified Fix:** Kept `searchEvidenceClips` strictly `readOnlyHint: true`, enforced `await client.requestUserInteraction(...)` on `sendSupportMessage` before dispatching any network write, documented agent boundaries in `/public/llms.txt`, and invoked `unregisterTool()` in `useEffect` teardown.

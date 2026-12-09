# Work Breakdown Structure (WBS) - Lab 05: Real-Time & Agentic Web

**Course:** Web Development — University of Information Technology (UIT - VNUHCM)  
**Instructor:** MSc. Tran Vinh Khiem (Smart Software System Team - S3T)  
**Student:** Trần Hữu Thắng — MSSV: 24521614  
**Repository:** `https://github.com/tranhuuthang224/24521614_TranHuuThang_Lab05`

---

## Branch `ex1` — Sprint 1: Pure Reducer, Split Context & Derived Pagination (Ex 0.1 & 0.2)
- [x] **Task 1.0:** Repository governance (`project-rules.md`, `TASK_DECOMPOSITION.md`, `AI_FAILURE_AUDIT.md`, `.env.example`, `.gitignore`).
- [x] **Task 1.1 (Ex 0.1):** Pure `appReducer(state, action)` and Split Context (`AppStateContext`, `AppDispatchContext`) in `src/context/AppProvider.jsx` with `dataset.theme` DOM synchronization.
- [x] **Task 1.2 (Ex 0.1):** Dispatch-only `ThemeToggle.jsx` proving zero re-renders on pagination or filter updates.
- [x] **Task 1.3 (Ex 0.2):** Zero-effect `EvidenceGrid.jsx` computing `filtered`, `totalPages`, and `visibleItems` synchronously via `useMemo` with stable `key={clip._id}` and `AbortController`-safe loading.
- [x] **Task 1.4 (Ex 0.2 / Sprint 1):** Responsive `@container` layout, `min-height: 100dvh`, `44x44px` touch targets, and `#JusticeForHimassTanVuu` Evidence Dashboard shell (`scripts/verify-ex1.js`).

## Branch `ex2` — Sprint 2: 60fps Reels & Express 5 + Mongoose 8 Atomic `$inc` (Ex 1.1 & 1.2)
- [x] **Task 2.1 (Ex 1.1):** Vertical `100dvh` reels container with `scroll-snap-type: y mandatory`, `object-fit: cover`, and `IntersectionObserver({ threshold: 0.75 })` guarded `video.play().catch()` + offscreen `.pause()`.
- [x] **Task 2.2 (Ex 1.1):** Zero-dependency GPU-accelerated `@keyframes marquee` telemetry ticker (`translate3d`) with `@media (prefers-reduced-motion: reduce)` and visible pause control.
- [x] **Task 2.3 (Ex 1.2):** Mongoose 8 `EvidenceReel` schema (`endorsements: Number`, `{ timestamps: true }`, compound index) and Express 5 `PATCH /api/v2/reels/:id/endorse` using atomic `{ $inc: { endorsements: 1 } }`.
- [x] **Task 2.4 (Sprint 2):** Wire `ReelCard.jsx` to backend atomic `$inc` endpoint + concurrency stress test (`scripts/verify-ex2.js`).

## Branch `ex3` — Sprint 3: Leak-Free Real-Time Sync, Firebase v10+ & Agentic WebMCP (Ex 2.1, 2.2, 3.1, 3.2)
- [x] **Task 3.1 (Ex 2.1):** Leak-free `useRealtimeRoom.js` with `[roomId, dispatch]` dependencies, `VITE_PUSHER_KEY` env loading, and `unbind_all()` / `unsubscribe()` / `disconnect()` teardown.
- [x] **Task 3.2 (Ex 2.1):** Modern Firebase v10+ Modular SDK auth (`src/lib/firebase.js`: `initializeApp`, `getAuth`, `GoogleAuthProvider`, `signInWithPopup`).
- [x] **Task 3.3 (Ex 2.2):** Normalized `Message` schema, resilient MongoDB Change Streams (`server/changeStream.js`), and `verifyFirebaseToken` Express 5 middleware (HTTP 401 guard).
- [x] **Task 3.4 (Ex 3.1 & 3.2):** W3C WebMCP hooks (`useEvidenceMcp.js` for read-only `searchEvidenceClips`, `useWebMcpChatTools.js` for mutating `sendSupportMessage` with mandatory `client.requestUserInteraction()` consent gate & `unregisterTool()` cleanup).
- [x] **Task 3.5 (Ex 3.2 & Sprint 3):** `/public/llms.txt`, `/public/robots.txt`, `lucide-react` polish, `@container` 600px adaptive drawer (`aria-expanded`), WCAG 2.2 AA (`aria-live="polite"`, `>= 44x44px`, `>= 4.5:1`), and full verification (`scripts/verify-ex3.js`).

---

## Branch `hw1` — Homework 1: #JusticeForHimassTanVuu Telemetry Reels Platform (Slides 19 & 30)
- [x] **Task HW1.1:** `RecoilTelemetryHud.jsx` derived 60fps overlay (`fps`, `verticalRecoilDeg`, `syncOffsetMs`, `NOMINAL`/`MARGINAL`/`DESYNC` badges, `calcZoneDelta` via `useMemo`).
- [x] **Task HW1.2:** Zero-effect derived filtering across player tags (`Himass` / `TanVuu`), tournament stages, and server zones with `AbortController`.
- [x] **Task HW1.3:** Mongoose 8 `AppealSignature.js` with `{ reelId: 1, voterHash: 1 }` compound unique index + SHA-256 fingerprint.
- [x] **Task HW1.4:** Express 5 idempotent `PATCH /api/v2/reels/:id/endorse` & `POST /api/v2/reels/:id/signatures` returning HTTP `409 Conflict` on duplicate signatures + `GET /api/v2/reels/:id/telemetry` (`scripts/verify-hw1.js`).

---

## Branch `hw2` — Homework 2: Agentic WebMCP Evidence & Chat Copilot (Slides 20 & 31)
- [x] **Task HW2.1:** `src/agent/webmcpRegistry.js` registering `queryEvidenceTelemetry` (`readOnlyHint: true`), `compareBanTimeline` (`readOnlyHint: true`), and `draftCommunityAppeal` (`readOnlyHint: false`) with 100 req/min rate limiting & clean `unregisterTool` teardown.
- [x] **Task HW2.2:** Strict Zod `inputSchema` validation, prompt-injection sanitization, and mandatory `client.requestUserInteraction()` Human-in-the-Loop consent gate (zero silent mutations).
- [x] **Task HW2.3:** Machine-readable `/public/llms.txt` directory and AI crawler `/public/robots.txt` policies.
- [x] **Task HW2.4:** Dual-interface 2-column `AgentCopilotWorkspace.jsx` (`/copilot`) + `POST /api/v2/appeals` staging endpoint (`scripts/verify-hw2.js`).

---

## Branch `hw3` — Homework 3: Multi-Room Real-Time Chat & Production Deploy (Slides 21 & 32)
- [x] **Task HW3.1:** Dual-room real-time architecture (`appeal-hub`: `#JusticeForHimassTanVuu` & `tactical-room`: `Hen Ho Nhung Khong Yeu`) with strict room-scoped message isolation across 20+ messages on 1 persistent WebSocket.
- [x] **Task HW3.2:** CSWSH `Origin`-validated WebSocket handshake (`noServer: true`), query-token leak prevention, companion HTTP security headers, and `verifyFirebaseToken` HTTP 401 Zero-Leak Boundary.
- [x] **Task HW3.3:** Responsive `@container chatWorkspace (max-width: 600px)` adaptive drawer (`aria-expanded`, Escape dismissal), `>= 44x44px` targets, `#161F30` / `#F8FAFC` contrast.
- [x] **Task HW3.4:** Single-port production SPA static bundle serving in `server/index.js`, `render.yaml` deployment blueprint, complete `AI_FAILURE_AUDIT.md`, and full verification (`scripts/verify-hw3.js`).

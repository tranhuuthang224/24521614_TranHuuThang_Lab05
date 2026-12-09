# Lab 05: Pure Reducer Architecture, 60fps Telemetry Reels, Real-Time & Agentic Web

- **Course:** Web Development — University of Information Technology (UIT - VNUHCM)
- **Instructor:** MSc. Tran Vinh Khiem (Smart Software System Team - S3T)
- **Student:** Trần Hữu Thắng (MSSV: 24521614)

## Tech Stack
- **Frontend:** React 19, React Router v7, Vite 6, CSS Modules & Modern CSS (`@container`, `100dvh`, `scroll-snap-type: y mandatory`, native `<dialog>`)
- **Backend:** Express 5, Mongoose 8, MongoDB Change Streams, Pusher & Origin-Verified WebSocket (`ws`)
- **Auth & Agentic Web:** Firebase v10+ Modular SDK, Firebase Admin Bearer Token Guard (`verifyFirebaseToken`), W3C WebMCP (`navigator.modelContext`), Zod, `lucide-react`

## Git Branch Guide
Every branch runs, passes verification, and builds standalone:
- `ex1` — **Sprint 1 (Ex 0.1 & 0.2):** Pure `useReducer`, Split `AppStateContext` / `AppDispatchContext`, dispatch-only `ThemeToggle`, zero-effect derived `EvidenceGrid` pagination, `@container` responsive layout.
- `ex2` — **Sprint 2 (Ex 1.1 & 1.2):** 60fps Vertical Reels (`100dvh`, `scroll-snap-type: y mandatory`, `object-fit: cover`, `IntersectionObserver`), CSS `@keyframes marquee`, Express 5 + Mongoose 8 atomic `$inc`.
- `ex3` — **Sprint 3 (Ex 2.1–3.2):** Leak-free `useRealtimeRoom` (`[roomId, dispatch]` + `disconnect()`), Firebase v10+ Modular Auth + `verifyFirebaseToken` (HTTP 401), MongoDB Change Streams, WebMCP consent gate, `/public/llms.txt`.
- `hw1` — **Homework 1:** `#JusticeForHimassTanVuu` Telemetry Reels Platform — `RecoilTelemetryHud` (`NOMINAL`/`MARGINAL`/`DESYNC`, `calcZoneDelta`), zero-effect player/stage filtering, `AppealSignature` compound unique index `{ reelId, voterHash }` + idempotent HTTP `409 Conflict` `$inc` pipeline.
- `hw2` — **Homework 2:** Agentic WebMCP Evidence & Chat Copilot — 3 typed tools (`queryEvidenceTelemetry`, `compareBanTimeline`, `draftCommunityAppeal`), 100 req/min rate limit, prompt-injection defense, Human-in-the-Loop `<dialog>` consent gate, `/public/llms.txt` & `/public/robots.txt`, 2-column `AgentCopilotWorkspace`.
- `hw3` — **Homework 3:** Multi-Room Real-Time Chat (`Community Appeal Hub` & `Hen Ho Nhung Khong Yeu`) — scoped room isolation, CSWSH `Origin`-verified WebSocket upgrade, Firebase v10+ / Bearer 401 guard, `@container` 600px adaptive drawer, WCAG 2.2 AA polish, and single-port production SPA serving (`render.yaml`).
- `main` — Unified complete Lab 05 submission (`ex1`–`ex3` + `hw1`–`hw3`).

## Quick Start (Development)
```bash
npm install
cp .env.example .env
npm run server
npm run dev
```
Open `http://localhost:5173` (routes: `/evidence`, `/reels`, `/copilot`, `/chat`).

## Verification & Production Deploy
Run all 6 automated verification suites (`ex1`, `ex2`, `ex3`, `hw1`, `hw2`, `hw3`) and build the production bundle:
```bash
npm run test:verify
npm run build
npm start
```
In production (`npm run build && npm start`), Express 5 serves both the compiled Vite SPA (`dist/`) and `/api/v2/*` + `/ws` real-time streams on `PORT` (see `render.yaml`).

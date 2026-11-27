# Lab 05: Pure Reducer Architecture, 60fps Reels, Real-Time & Agentic Web

- **Course:** Web Development — University of Information Technology (UIT - VNUHCM)
- **Instructor:** MSc. Tran Vinh Khiem (Smart Software System Team - S3T)
- **Student:** Trần Hữu Thắng (MSSV: 24521614)

## Tech Stack
- **Frontend:** React 19, React Router v7, Vite 6, CSS Modules & Modern CSS (`@container`, `100dvh`, `scroll-snap`)
- **Backend:** Express 5, Mongoose 8, MongoDB Change Streams, Pusher / WebSocket
- **Auth & Agentic Web:** Firebase v10+ Modular SDK, Firebase Admin token guard, W3C WebMCP (`navigator.modelContext`), `lucide-react`

## Git Branch Guide (Exercises)
Each branch builds cleanly on the previous exercise and runs standalone:
- `ex1` — **Sprint 1 (Ex 0.1 & 0.2):** Pure `useReducer`, Split `AppStateContext` / `AppDispatchContext`, dispatch-only `ThemeToggle`, zero-effect derived `EvidenceGrid` pagination, `@container` responsive layout.
- `ex2` — **Sprint 2 (Ex 1.1 & 1.2):** 60fps Vertical Reels (`100dvh`, `scroll-snap-type: y mandatory`, `object-fit: cover`, `IntersectionObserver`), CSS `@keyframes marquee` HUD, Express 5 + Mongoose 8 atomic `$inc` (`PATCH /api/v2/reels/:id/endorse`).
- `ex3` — **Sprint 3 (Ex 2.1, 2.2, 3.1 & 3.2):** Leak-free `useRealtimeRoom` (`[roomId, dispatch]` + `disconnect()`), Firebase v10+ Modular Auth + Express 5 `verifyFirebaseToken`, MongoDB Change Streams, W3C WebMCP tools (`searchEvidenceClips`, `sendSupportMessage` with `requestUserInteraction()` consent gate), `/public/llms.txt`.
- `main` — Unified complete Exercises submission.

## Quick Start
```bash
npm install
cp .env.example .env
npm run dev
```
For `ex2` and `ex3` full-stack mode (Express 5 API + frontend):
```bash
npm run server
npm run dev
```
Run verification checks on any branch:
```bash
npm run test:verify
npm run build
```

# Lab 05: Project Rules & Full-Stack Verification Contract

**Smart Software System Team (S3T) | University of Information Technology (UIT - VNUHCM)**  
**Instructor:** MSc. Tran Vinh Khiem  
**Student:** Trần Hữu Thắng (MSSV: 24521614)

---

## 1. Pedagogical Manifesto
> "HTML is the foundation. CSS enhances presentation. JavaScript enhances behavior. AI enhances the developer."

## 2. Lab 5 Mandatory Verification Contract
1. **Zero Redundant `useEffect` Hooks:** Derived filtering, pagination slices, and computed UI metrics must be evaluated synchronously during render (`useMemo`), never stored in secondary `useEffect` chains.
2. **Pure `useReducer` & Split Context Isolation:** State (`AppStateContext`) and dispatch (`AppDispatchContext`) must live in separate contexts so dispatch-only controls (`ThemeToggle`) never re-render when data or page state shifts.
3. **60fps Media & Atomic Backend Concurrency:** Vertical reels use `100dvh`, `scroll-snap-type: y mandatory`, `object-fit: cover`, `IntersectionObserver({ threshold: 0.75 })` with guarded `video.play().catch()`, and Mongoose 8 atomic `$inc` mutations.
4. **Zero WebSocket Leaks & Modular Auth:** `useRealtimeRoom` restricts dependencies strictly to `[roomId, dispatch]` with `channel.unbind_all()`, `pusher.unsubscribe()`, and `pusher.disconnect()` teardown; Firebase uses v10+ Modular SDK only.
5. **Mandatory Human-in-the-Loop WebMCP Consent:** Mutating `navigator.modelContext` tools must await `client.requestUserInteraction()` before executing network writes and unregister cleanly on unmount.
6. **Zero Committed Secrets:** All keys stay in `.env` (gitignored), with only `.env.example` committed and client-public keys prefixed `VITE_*`.

---

## 3. Deprecation Audit: Legacy Lab 5 vs. Modern Standard

| Deprecated / Buggy Pattern | Modern S3T Standard (Enforced) |
|---|---|
| `class=` JSX typos & inverted `dataset.theme` click mutation | `className=` & `useEffect(() => { document.documentElement.dataset.theme = state.theme; }, [state.theme])` |
| `useState("")` for arrays & secondary `useEffect` pagination slicing | `useState([])` / reducer arrays & pure `useMemo` derived filtering/pagination + `key={item._id}` |
| Rigid `800px` fixed-width containers | `100dvh`, CSS `@container` queries, `clamp()` typography, `>= 44x44px` touch targets |
| `react-ticker`, `@material-ui/core` (MUI v4), `styled-components`, `phosphor-react` | Pure CSS `@keyframes marquee` (`translate3d`), `prefers-reduced-motion`, semantic HTML5, CSS Modules, `lucide-react` |
| `object-fit: fill` & unguarded `video.play()` | `object-fit: cover` & `videoRef.current?.play().catch(...)` inside `IntersectionObserver` |
| Mongoose callbacks, `{ useNewUrlParser, useUnifiedTopology }`, `likes: String` | Mongoose 8 `async/await`, `endorsements: Number`, atomic `findByIdAndUpdate(..., { $inc: { endorsements: 1 } })` |
| `useEffect(..., [messages])` WebSocket reconnect loop & hardcoded Pusher keys | `useEffect(..., [roomId, dispatch])` + full teardown + `import.meta.env.VITE_PUSHER_KEY` |
| Firebase v8 namespaced `firebase.initializeApp()` / `firebase.auth()` | Firebase v10+ Modular SDK (`initializeApp`, `getAuth`, `GoogleAuthProvider`, `signInWithPopup`) |
| Autonomous mutating AI tool execution | `navigator.modelContext.registerTool` + `client.requestUserInteraction()` + `/public/llms.txt` |

---

## 4. Git Branch Governance
- `ex1` — Sprint 1: Exercise 0.1 & 0.2 (Pure `useReducer`, Split Context, Zero-Effect Derived Pagination, `@container` Dashboard Shell)
- `ex2` — Sprint 2: Exercise 1.1 & 1.2 (60fps Vertical Reels, `IntersectionObserver`, CSS Marquee, Express 5 + Mongoose 8 Atomic `$inc`)
- `ex3` — Sprint 3: Exercise 2.1, 2.2, 3.1 & 3.2 (Leak-free WebSocket, Change Streams, Firebase v10+ Auth Guard, W3C WebMCP + Consent Gate + `llms.txt`)
- `main` — Unified Exercises submission

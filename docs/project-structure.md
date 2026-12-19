# FirstGear Driving School — Deep Project Structure & File Guide

> A foundational, file-by-file reference explaining **every folder and file** in this repository, **why it exists**, and **how all the pieces talk to each other** at runtime.
>
> Read this alongside [`../plan.md`](../plan.md) (business rules, UI tokens, and Git workflow) and your personal handbook in `docs/`.

---

## 1. Big Picture: How the System Works End-to-End

FirstGear is a **monorepo** containing three main parts:
- **`frontend/`** — Next.js 15 (App Router) + React + TypeScript + Tailwind CSS + shadcn/ui + TanStack Query + React Big Calendar (`http://localhost:3000`).
- **`backend/`** — Node.js + Express.js (JavaScript ESM) + `@supabase/supabase-js` + WebSockets (`ws`) + JWT + Zod (`http://localhost:8000`).
- **`database/`** — Supabase PostgreSQL schema & seed SQL (16 relational tables, hard anti-double-booking constraints).

### Request & Real-Time Data Flow

```text
User clicks a button in a Next.js page (e.g. "Start Lesson")
  │
  ▼
frontend/src/features/<role>/hooks/*.ts     ← TanStack Query mutation / query
  │
  ▼
frontend/src/features/<role>/api.ts         ← Typed endpoint wrapper
  │
  ▼
frontend/src/lib/api-client.ts              ← Adds Authorization: Bearer <jwt>, parses { success, message, data }
  │
  ▼  HTTP (http://localhost:8000/api/v1/...)
backend/src/app.js                          ← CORS, JSON parsing, mounts module routers
  │
  ▼
backend/src/modules/<role>/<role>.routes.js ← authenticate (JWT) + requireRoles(...) (RBAC)
  │
  ▼
<role>.controller.js                        ← Validates params/body with Zod, calls service, wraps sendSuccess()
  │
  ▼
<role>.service.js                           ← Enforces business rules, reads/writes Supabase PostgreSQL
  │
  ├──► database (Supabase PostgreSQL)       ← Persists rows + checks constraints (e.g. no double-booking)
  ├──► notifications table                  ← Offline-safe alerts (non-blocking)
  └──► utils/websocket.js (wsManager)       ← Broadcasts real-time event (e.g. lesson.completed)
                                                  │
                                                  ▼  WebSocket (ws://localhost:8000/ws?token=<jwt>)
                                            frontend/src/lib/websocket.ts
                                                  │
                                                  ▼
                                            Invalidates matching TanStack Query keys → UI auto-refreshes!
```

### Core Architectural Principle: Vertical Slice Ownership
Each team member owns a complete **vertical slice** across `frontend/src/app/<role>/`, `frontend/src/features/<role>/`, and `backend/src/modules/<role>/`. This minimizes merge conflicts because teammates rarely touch the same files.

| Developer | Vertical Slice | Owned Folders |
| :--- | :--- | :--- |
| **Nandana** | Owner / Admin | `frontend/src/app/admin/`, `frontend/src/features/admin/`, `backend/src/modules/admin/` |
| **Sooraj** | Learner | `frontend/src/app/learner/`, `frontend/src/features/learner/`, `backend/src/modules/learner/` |
| **Surya** | Instructor | `frontend/src/app/instructor/`, `frontend/src/features/instructor/`, `backend/src/modules/instructor/` |
| **Vrindha** | Staff Desk & Parent | `frontend/src/app/staff/`, `parent/`, `frontend/src/features/staff/`, `parent/`, `backend/src/modules/staff/`, `parent/` |

---

## 2. Root-Level Files & Folders

| Path | Purpose |
| :--- | :--- |
| `README.md` | Minimal project overview: tech stack, team ownership table, quick-start commands, and branch rule. |
| `plan.md` | **Master specification**: FirstGear Pune business rules, repository layout, RBAC matrix, API response envelopes, WebSocket event catalog, Git workflow, and locked **minimal card-based UI standards**. |
| `.env.example` | Reference template listing all environment variables shared across backend and frontend (safe to commit — contains placeholders only). |
| `.gitignore` | Prevents committing secrets (`.env`, `.env.local`), dependencies (`node_modules/`), build outputs (`.next/`), TypeScript cache (`*.tsbuildinfo`), and logs. |
| `assets/common/` | Shared static brand assets (logos, common imagery) not tied to a single portal. |
| `docs/` | Developer handbooks and architecture docs (detailed below). |
| `database/` | PostgreSQL DDL schema and initial seed data (detailed below). |
| `backend/` | Node.js + Express REST API and WebSocket server (detailed below). |
| `frontend/` | Next.js multi-portal web application (detailed below). |

---

## 3. `docs/` — Team Handbooks & Specifications

| File | What It Contains |
| :--- | :--- |
| `docs/nandana-owner.md` | Nandana's handbook for the **Owner / Admin Portal** (`/admin/*`, `/api/v1/admin/*`): KPIs, fleet/breakdowns, fine tracing, GST billing, payroll, UI rules, and commit checklist. |
| `docs/sooraj-learner.md` | Sooraj's handbook for the **Learner Portal** (`/learner/*`, `/api/v1/learner/*`): KYC/signature, self-booking, 3-hour cancellation rule, road-sign mock quiz, licence tracker, UI rules, and commit checklist. |
| `docs/surya-instructor.md` | Surya's handbook for the **Instructor Portal** (`/instructor/*`, `/api/v1/instructor/*`): mobile-first timetable, start lesson, post-lesson skill notes, learner history, breakdown reporting, payroll, UI rules, and commit checklist. |
| `docs/vrindha-staff-parent.md` | Vrindha's handbook covering both **Staff / Tutor Desk** (`/staff/*`) and **Parent Portal** (`/parent/*`): enquiries, admissions, licence paperwork, strict parent-to-child ownership rules, UI rules, and commit checklist. |
| `docs/project-structure.md` | **This file** — complete folder and file map across the whole repository. |

---

## 4. `database/` — Supabase PostgreSQL Layer

| File | Purpose & Key Contents |
| :--- | :--- |
| `database/schema.sql` | **Single source of truth for the database schema.** Declares Postgres extensions (`uuid-ossp`, `btree_gist`), enums (`user_role`, `lesson_status`, `licence_stage`, `vehicle_status`, etc.), and all **16 tables**: `users`, `instructors`, `courses`, `vehicles`, `learners`, `enquiries`, `enrollments`, `lessons`, `lesson_progress`, `road_sign_questions`, `quiz_attempts`, `licence_applications`, `vehicle_logs`, `traffic_fines`, `invoices`, `payments`, `instructor_payroll`, `notifications`. Includes hard `EXCLUDE USING gist` constraints (`no_instructor_overlap`, `no_vehicle_overlap`) so double-booking is impossible even under race conditions. |
| `database/seed.sql` | Realistic **FirstGear Pune** starter dataset: the 4 official courses (`Two-Wheeler`, `Car Learner`, `Car + Licence`, `Refresher`), 12 dual-control cars (`CAR-01`–`CAR-12`), 6 scooters (`SCOOT-01`–`SCOOT-06`), and sample RTO road-sign quiz questions. |

---

## 5. `backend/` — Node.js + Express + Supabase API

### 5.1 Backend Root Files

| File | Purpose |
| :--- | :--- |
| `backend/package.json` | Declares ESM mode (`"type": "module"`), scripts (`dev`, `start`, `test`), and dependencies (`express`, `@supabase/supabase-js`, `jsonwebtoken`, `bcryptjs`, `ws`, `zod`, `cors`, `dotenv`, `multer`). |
| `backend/package-lock.json` | Locked dependency tree for reproducible `npm install` across all 4 teammates. |
| `backend/.env.example` | Backend-specific environment template (`PORT`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `JWT_SECRET_KEY`, business rule defaults). |
| `backend/.env` | Local machine secrets (**git-ignored**). Copy from `.env.example` and fill with real Supabase keys. |
| `backend/plan.md` | Backend coding conventions: 3-file module pattern, RBAC rules, response envelopes, WebSocket broadcasts, and commit habits. |

### 5.2 Server Bootstrap & Shared Infrastructure (`backend/src/`)

| Path | Responsibility |
| :--- | :--- |
| `src/server.js` | **Entry point.** Creates the Node HTTP server wrapping the Express app, attaches the WebSocket server (`ws`) at `/ws?token=<jwt>`, handles `ping`/`pong` heartbeats, registers/cleans up connected sockets in `wsManager`, and starts listening on `PORT` (`8000`). |
| `src/app.js` | **Express app factory.** Configures CORS (`env.corsOrigins`), JSON body parsing, root `GET /` API info route, `GET /health` health check, mounts all 6 module routers under `/api/v1/*`, adds a structured 404 handler, and registers the global `errorHandler`. |
| `src/config/env.js` | Loads `.env` via `dotenv` and exports a single typed-by-convention `env` object (ports, JWT settings, Supabase config, CORS origins, and FirstGear business constants: 18% GST, ₹450 extra lesson, 3h late cancel, 30d/6m RTO rules). |
| `src/config/supabase.js` | Initializes the server-side **Supabase service-role client** (`supabase`). Falls back safely to `https://placeholder.supabase.co` with a console warning when `.env` still has placeholders so the server boots cleanly for local UI checks. **Never expose this key to the frontend.** |
| `src/middleware/auth.js` | Exports `createAccessToken`, `createRefreshToken`, `decodeToken`, and the `authenticate` middleware. Verifies `Authorization: Bearer <token>`, loads the active user from `users`, and attaches `req.user`. |
| `src/middleware/permissions.js` | Exports `requireRoles(...allowedRoles)` RBAC middleware. Returns `403 FORBIDDEN` if `req.user.role` is not allowed. |
| `src/middleware/errorHandler.js` | Global Express error middleware. Converts `AppError` instances into clean JSON error envelopes and hides unexpected internal stack traces behind a generic `500` response. |
| `src/utils/response.js` | Standard API envelope helpers: `sendSuccess(res, data, message, statusCode)`, `sendError(res, statusCode, detail, code)`, and `AppError` class. Keeps every endpoint response predictable for the frontend. |
| `src/utils/businessRules.js` | Pure reusable domain helpers: `calculateGstInvoice()` (18% GST split into 9% CGST + 9% SGST vs 0% GST govt RTO fee), `isLateCancellation()` (`< 3h` rule), and `computeLicenceDates()` (+30 days DL eligible, +6 months LL expiry). |
| `src/utils/time.js` | **IST timezone helpers** (`Asia/Kolkata`, UTC+05:30). `getIstDayRange()`, `getIstMonthRange()`, `formatIstTime()`, `formatIstDateTime()`. Prevents midnight bugs between `00:00` and `05:30 IST` when querying UTC `TIMESTAMPTZ` columns. |
| `src/utils/websocket.js` | Exports `wsManager` (`ConnectionManager`). Tracks active WebSocket connections by `userId` and `role`, and sends targeted JSON events (`broadcastEvent(event, payload, { targetRoles, targetUserIds })`). |

### 5.3 Feature Modules (`backend/src/modules/`)

Every module follows the **3-file separation of concerns**:
- **`*.routes.js`** — Maps URL paths + HTTP verbs + `authenticate` + `requireRoles(...)` to controller handlers.
- **`*.controller.js`** — Parses/validates request params & body using **Zod**, calls the service, returns `sendSuccess(...)`, forwards errors via `next(err)`.
- **`*.service.js`** — Pure business logic and Supabase PostgreSQL queries. Throws `AppError` on domain/rule violations.

| Module | Owner | Files & Current Contents |
| :--- | :--- | :--- |
| `modules/auth/` | Shared | `auth.routes.js`, `auth.controller.js`, `auth.service.js` — `POST /login` (bcrypt check + JWT pair), `POST /register` (duplicate check, auto-creates `learners` row for `LEARNER` role), `GET /me`. |
| `modules/admin/` | **Nandana** | `admin.routes.js`, `admin.controller.js`, `admin.service.js` — Mounted at `/api/v1/admin` (`ADMIN` only). Period-filtered owner dashboard summary (revenue, dues, active learners, fleet status, expiring licences). |
| `modules/instructor/` | **Surya** | **Fully implemented:**<br>• `instructor.routes.js` — All 10 routes under `/api/v1/instructor` (`INSTRUCTOR` \| `ADMIN`).<br>• `instructor.controller.js` — Zod schemas for scores (`1–5` or `null`), UUID validation, availability, and breakdown payloads.<br>• `instructor.service.js` — IST-scoped dashboard, start-lesson window & single-active-lesson guards, pseudo-transactional progress notes with rollback stack, automatic course quota countdown with optimistic locking, most-practised primary vehicle calculation, learner history with recent-window weak skills & quiz readiness, breakdown reporting with duplicate guard & affected-lesson lookup, and live monthly payroll estimate.<br>• `instructor.notify.js` — Non-blocking helper that writes offline-safe alerts into the `notifications` table. |
| `modules/learner/` | **Sooraj** | `learner.routes.js`, `learner.controller.js`, `learner.service.js` — Mounted at `/api/v1/learner` (`LEARNER` only). Dashboard summary, `GET`/`PATCH` profile, and `GET` lessons schedule. |
| `modules/staff/` | **Vrindha** | `staff.routes.js`, `staff.controller.js`, `staff.service.js` — Mounted at `/api/v1/staff` (`STAFF` \| `ADMIN`). Staff dashboard summary and enquiries module. |
| `modules/parent/` | **Vrindha** | `parent.routes.js`, `parent.controller.js`, `parent.service.js` — Mounted at `/api/v1/parent` (`PARENT` only). Exports `verifyParentOwnsLearner()` ownership guard and `listLinkedChildren()`. |

### 5.4 Backend Tests (`backend/tests/`)

| File | Purpose |
| :--- | :--- |
| `tests/helpers/fakeSupabase.js` | Lightweight in-memory stand-in for the Supabase query builder (`select`, `insert`, `update`, `delete`, filters, joins, `23505` unique errors, and forced failure injection via `failOn`) so real service logic can be tested without a live DB or network. |
| `tests/instructor.logic.test.js` | **21 automated unit tests** (run with `cd backend && npm test` using Node's built-in `node:test`) verifying start windows, leave/breakdown guards, progress completion, double-submit protection, extra-lesson quota skipping, course completion, rollback on DB failure, primary vehicle calculation, targeted notifications, breakdown duplicate/rollback safety, sick-leave deduplication, and payroll calculation. |

---

## 6. `frontend/` — Next.js 15 App Router Multi-Portal UI

### 6.1 Frontend Config Files

| File | Purpose |
| :--- | :--- |
| `frontend/package.json` | Dependencies (`next`, `react`, `@tanstack/react-query`, `react-big-calendar`, `date-fns`, `lucide-react`, `@supabase/supabase-js`, `clsx`, `tailwind-merge`, `class-variance-authority`) and scripts (`dev`, `build`, `start`, `lint`, `typecheck`). |
| `frontend/package-lock.json` | Locked npm dependency tree. |
| `frontend/tsconfig.json` | Strict TypeScript config with `@/*` path alias mapping to `./src/*`. |
| `frontend/next.config.ts` | Next.js configuration (allows remote images from `*.supabase.co`). |
| `frontend/tailwind.config.ts` | Tailwind CSS theme tokens mapped to CSS variables defined in `globals.css`. |
| `frontend/postcss.config.mjs` | PostCSS pipeline running Tailwind and Autoprefixer. |
| `frontend/components.json` | `shadcn/ui` CLI registry configuration (aliases `@/components/ui`, `@/lib/utils`). |
| `frontend/.env.example` | Frontend public env template (`NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_WS_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`). |
| `frontend/.env.local` | Local frontend env overrides (**git-ignored**). |
| `frontend/plan.md` | Frontend engineering standards, ownership table, and strict minimal UI rules. |
| `frontend/public/assets/images/` | Static public images served at `/assets/images/*`. |

### 6.2 Core Utilities, Middleware & Types (`frontend/src/`)

| Path | Responsibility |
| :--- | :--- |
| `src/middleware.ts` | Next.js Edge Middleware matching `/admin/*`, `/instructor/*`, `/staff/*`, `/learner/*`, `/parent/*`. Reads the `fg_role` cookie and redirects users to `/login` if they try to open a portal outside their role. |
| `src/types/shared.ts` | Shared TypeScript enums and interfaces used across all portals (`UserRole`, `GenderType`, `VehicleType`, `VehicleStatus`, `LessonStatus`, `LicenceStage`, `ApiResponse<T>`, `UserPublic`, `CalendarLessonEvent`). |
| `src/lib/api-client.ts` | Centralized `apiRequest<T>(path, options)` wrapper around `fetch`. Automatically prepends `NEXT_PUBLIC_API_URL`, attaches the Bearer JWT token from `localStorage`, parses JSON errors into `ApiError`, and returns typed `ApiResponse<T>`. |
| `src/lib/auth.ts` | Browser session helpers: `getAccessToken()`, `saveAuthSession(token, role)` (writes `localStorage` + `fg_role` cookie), `clearAuthSession()`, and `getPortalHomeByRole(role)`. |
| `src/lib/supabase.ts` | Browser-safe Supabase client using the public **anon key** (used only for client-side storage/public reads if needed). |
| `src/lib/websocket.ts` | `connectRealtimeSocket(queryClient)`. Opens `ws://.../ws?token=<jwt>` and maps incoming server event names (`lesson.booked`, `lesson.completed`, `vehicle.breakdown`, `payment.recorded`, etc.) to TanStack Query `invalidateQueries()` calls so open portals stay live. |
| `src/lib/utils.ts` | `cn()` (safe Tailwind class merger via `clsx` + `tailwind-merge`) and `formatINR()` (Indian Rupee `en-IN` currency formatter). |

### 6.3 Shared UI Components (`frontend/src/components/`)

| Path | Responsibility |
| :--- | :--- |
| `components/ui/button.tsx` | Reusable `shadcn/ui` Button component with variants (`default`, `secondary`, `outline`, `destructive`, `ghost`) and sizes (`sm`, `default`, `lg`). |
| `components/ui/card.tsx` | Reusable `shadcn/ui` Card primitives (`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`). |
| `components/ui/badge.tsx` | Reusable `shadcn/ui` Badge primitive for status indicators. |
| `components/providers/app-providers.tsx` | Client-side root provider wrapping the app in TanStack Query's `QueryClientProvider` (30s staleTime) and connecting the real-time WebSocket once on mount. |
| `components/shared/portal-shell.tsx` | **Unified layout chrome** shared by all 5 portals: responsive sidebar/header navigation, active link highlighting, owner badge, and a **Sign out** button (clears session + query cache + redirects to `/login`). |
| `components/shared/timetable-calendar.tsx` | Shared **React Big Calendar** wrapper configured with `date-fns` (`en-IN`), operating hours `06:00–20:00`, 15-min steps, and `day`/`week`/`month`/`agenda` views. |

### 6.4 Feature Modules (`frontend/src/features/`)

Each portal has its own isolated feature directory containing:
- **`types.ts`** — TypeScript shapes matching the backend API responses.
- **`api.ts`** — Thin methods calling `apiRequest(...)`.
- **`hooks/`** — TanStack Query `useQuery` and `useMutation` hooks (no raw `fetch` in React `useEffect`).
- **`components/`** — Domain-specific reusable UI components.

| Feature Folder | Files & Role |
| :--- | :--- |
| `features/auth/` | `types.ts`, `api.ts`, `hooks/use-auth.ts` (`useLogin`, `useRegister`, `useCurrentUser`). |
| `features/admin/` | `types.ts`, `api.ts`, `hooks/use-admin-dashboard.ts` (**Nandana**). |
| `features/learner/` | `types.ts`, `api.ts`, `hooks/use-learner-dashboard.ts` (**Sooraj**). |
| `features/staff/` | `types.ts`, `api.ts`, `hooks/use-staff-dashboard.ts` (**Vrindha**). |
| `features/parent/` | `types.ts`, `api.ts`, `hooks/use-parent-children.ts` (**Vrindha**). |
| `features/instructor/` | **Surya (complete reference implementation):**<br>• `types.ts`, `api.ts`, `utils.ts` (IST formatters + lesson kind labels).<br>• Hooks: `use-instructor-dashboard.ts` (60s poll), `use-instructor-timetable.ts` (`useInstructorTimetable`, `useNotesPendingLessons`, `useStartLesson`), `use-instructor-availability.ts`, `use-instructor-progress.ts`, `use-instructor-learners.ts` (list + history), `use-instructor-vehicles.ts` (list + breakdown report), `use-instructor-payroll.ts`.<br>• Components: `page-header.tsx`, `stat-card.tsx`, `state-views.tsx` (`LoadingCards`, `ErrorCard`, `EmptyCard`, `InlineError`), `status-badge.tsx` (`LessonStatusBadge`, `AvailabilityBadge`), `lesson-card.tsx` (status accent stripe + big IST time + learner/car/pickup), `lesson-actions.tsx` (server-driven Start / Log Notes controls), `availability-toggle.tsx` (sick leave card + affected lessons list). |

### 6.5 Next.js App Router Pages (`frontend/src/app/`)

In Next.js App Router, every `page.tsx` defines a URL route, and `layout.tsx` wraps every child route inside that segment with shared UI (like `PortalShell`).

| Route Segment | Files & Purpose |
| :--- | :--- |
| Root | `src/app/globals.css` (Tailwind base + CSS design tokens), `src/app/layout.tsx` (wraps app in `AppProviders`), `src/app/page.tsx` (landing portal directory linking to Login and all 5 portals). |
| `src/app/(auth)/` | Route group (parentheses don't appear in URL): `/login` (`login/page.tsx`) and `/register` (`register/page.tsx`) — minimal card forms wired to `useLogin` / `useRegister`. |
| `src/app/admin/` | **Nandana:** `layout.tsx` + 9 pages: `dashboard`, `enquiries`, `learners`, `timetable`, `vehicles`, `licences`, `payments`, `payroll`, `reports`. |
| `src/app/learner/` | **Sooraj:** `layout.tsx` + 8 pages: `dashboard`, `profile`, `booking`, `schedule`, `progress`, `road-sign-quiz`, `licence`, `payments`. |
| `src/app/instructor/` | **Surya (complete card-based UI):** `layout.tsx` + 6 pages: `dashboard` (Today stats + availability + lesson cards), `timetable` (calendar + selected lesson card), `progress-notes` (<20s mobile 1–5 skill rating flow), `learners` (debounced search + skill bars + weak-skill alerts + remarks), `breakdowns` (confirm + urgent alert + affected lessons), `payroll` (live current-month estimate + payout table). |
| `src/app/staff/` | **Vrindha:** `layout.tsx` + 7 pages: `dashboard`, `enquiries`, `admissions`, `learners`, `timetable`, `licence-tracking`, `payments`. |
| `src/app/parent/` | **Vrindha:** `layout.tsx` + 7 pages: `dashboard`, `learner-profile`, `schedule`, `attendance`, `progress`, `licence`, `payments`. |

---

## 7. Quick Cheat Sheet: "Where Do I Edit When I Want To...?"

| Goal | File(s) to Open |
| :--- | :--- |
| Change database tables, columns, or constraints | `database/schema.sql` (and run in Supabase SQL Editor) |
| Add a new backend endpoint for your role | `backend/src/modules/<role>/<role>.service.js` → `controller.js` → `routes.js` |
| Change a shared business rule (GST, 3h cancel, 30d/6m RTO) | `backend/src/utils/businessRules.js` or `backend/src/config/env.js` |
| Fix an IST vs UTC date bug on the backend | `backend/src/utils/time.js` |
| Add a new WebSocket event invalidation on the frontend | `frontend/src/lib/websocket.ts` (`EVENT_QUERY_MAP`) |
| Add a new API call & cache hook for your portal | `frontend/src/features/<role>/types.ts` → `api.ts` → `hooks/*.ts` |
| Change sidebar links for a portal | `frontend/src/app/<role>/layout.tsx` |
| Build or edit a page UI | `frontend/src/app/<role>/<page>/page.tsx` + `frontend/src/features/<role>/components/` |
| Test instructor business rules without a database | `cd backend && npm test` (`backend/tests/instructor.logic.test.js`) |

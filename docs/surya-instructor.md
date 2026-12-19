# Surya's Handbook — Instructor Portal (`instructor`)

> **Developer**: **Surya**
> **Role Owned**: Driving Instructors (10 Car & Scooter Tutors — Morning & Evening Shifts)
> **Portal URL**: `/instructor/*` | **API Prefix**: `/api/v1/instructor/*` | **RBAC Role**: `INSTRUCTOR`
> **Read First**: [`../plan.md`](../plan.md)

---

## 1. Your Owned Files (Strict Boundary — Zero Merge Conflicts)

| Layer | Owned Paths (Surya Only) |
| :--- | :--- |
| **Next.js Pages** | `frontend/src/app/instructor/**` |
| **Frontend Feature Code** | `frontend/src/features/instructor/**` (`components/`, `hooks/`, `api.ts`, `types.ts`) |
| **Express Backend Module** | `backend/src/modules/instructor/**` (`instructor.routes.js`, `instructor.controller.js`, `instructor.service.js`) |
| **Do NOT Touch Without PR** | `admin/` (Nandana), `learner/` (Sooraj), `staff/` & `parent/` (Vrindha), `database/schema.sql`, `frontend/src/components/ui/`. |

---

## 2. Pages & Features to Build (Mapped to FirstGear Scenes)

> **Mobile-First Priority**: Instructors check their 7 AM pick-up list, log skill ratings right after a lesson, and report breakdowns ("Car 7 won't start at 6:15 AM!") **directly from their smartphone**. Every screen must be effortless one-handed on a 375px screen.

| Route | Key Capabilities | FirstGear Business Rule |
| :--- | :--- | :--- |
| `/instructor/dashboard` | Today's assigned lessons (with pickup addresses & vehicle codes), quick **"Mark Sick Leave"** toggle (notifies Owner/Admin if lessons need reassignment), monthly completed lessons & hours taught | Scene 2: "The 7 AM rush" (instructor sick leave) |
| `/instructor/timetable` | **React Big Calendar** (default `day` view on mobile, `week` on desktop) showing assigned lessons, home pickup flag & address, start/complete lesson action, live WebSocket updates when bookings or vehicles change | Scene 2: Live digital timetable replacing whiteboard |
| `/instructor/progress-notes` | Fast (<20s) mobile post-lesson evaluation form: rate **Steering, Clutch Control, Gear Shifting, Reverse Parking, Hill Start, Traffic Rules** (1–5) + `next_lesson_focus` + remarks; automatically marks lesson `COMPLETED`, decrements learner's quota, and broadcasts `lesson.completed` so Sooraj (Learner) & Vrindha (Parent) see it instantly | Scene 3: "Clutch, brake and the hill start" |
| `/instructor/learners` | Quick learner lookup showing full training history, past skill trends, weak skills highlighted, and notes left by previous instructors so a substitute instructor never starts blind | Scene 3: No progress lost when instructor changes |
| `/instructor/breakdowns` | Urgent **"Report Vehicle Breakdown"** page (select assigned vehicle, enter location & issue) → marks vehicle `BREAKDOWN`, logs incident in `vehicle_logs`, and broadcasts `vehicle.breakdown` via WebSocket so Nandana (Owner/Admin) can 1-click reassign affected lessons | Scene 5: "Car 7 won't start!" |
| `/instructor/payroll` | Read-only view of completed teaching hours (45m car, 30m scooter, 60m refresher), hourly rate, and monthly payroll status (`DRAFT` / `APPROVED` / `PAID`) | Scene 6: Instructors paid for hours taught |

---

## 3. Backend API Endpoints (`backend/src/modules/instructor/instructor.routes.js`)

All routes require ``authenticate, requireRoles('INSTRUCTOR', 'ADMIN')``:

- `GET /api/v1/instructor/dashboard` — Today's lessons, monthly completed count & hours, leave status
- `PATCH /api/v1/instructor/availability` — Toggle `is_on_leave` + leave note (alerts Admin if lessons overlap)
- `GET /api/v1/instructor/timetable?start=...&end=...` — Instructor's scheduled & completed lessons
- `POST /api/v1/instructor/lessons/{id}/start` — Mark lesson `IN_PROGRESS`
- `POST /api/v1/instructor/lessons/{id}/progress` — Save structured skill ratings + notes, mark lesson `COMPLETED`, decrement `enrollment.lessons_remaining`, update `learner.primary_vehicle_id`, and broadcast `lesson.completed`
- `GET /api/v1/instructor/learners?q=...` | `GET /instructor/learners/{learner_id}/history` — Full past skill logs & quiz readiness
- `POST /api/v1/instructor/vehicles/{vehicle_id}/breakdown` — Mark vehicle `BREAKDOWN`, create `vehicle_logs` row, list affected upcoming lessons, broadcast `vehicle.breakdown` via WebSocket
- `GET /api/v1/instructor/payroll` — List instructor's monthly hours & payout records

---

## 4. TanStack Query Keys (`frontend/src/features/instructor/hooks/`)

- `["instructor", "dashboard"]`
- `["timetable", "instructor", dateRange]`
- `["instructor", "learners", search]`
- `["instructor", "learner-history", learnerId]`
- `["instructor", "payroll"]`
- `["vehicles", "instructor"]`

---

## 5. Strict Minimal & Consistent UI Rules (Surya)

> **Non-Negotiable**: Every Instructor page MUST visually match Nandana's, Sooraj's, and Vrindha's portals identically. Follow [`../plan.md`](../plan.md#8-strict-minimal--consistent-ui-standard-mandatory-across-all-4-portals).

- **Minimal, Clear & Thumb-Friendly**: Use `bg-slate-50` page canvas, `bg-white border border-slate-200 rounded-lg shadow-sm` cards, `text-slate-900` headings, `text-slate-500` labels, and `min-h-10` buttons for mobile use in the car. **Zero gradients, zero custom CSS files, zero extra UI libraries — shadcn/ui + Lucide (`h-4 w-4`) only.**
- **Standard Page Anatomy**:
  1. **Header**: `text-2xl font-semibold tracking-tight` title + 1-line subtitle; max **1 primary blue button** (or 1 red `destructive` button on `/instructor/breakdowns`).
  2. **KPI Strip** (Dashboard): Max 3 clean cards (`Today's Lessons`, `Completed This Month`, `Hours Taught`) with `tabular-nums`.
  3. **Main Surface**: Shared `<TimetableCalendar defaultView="day" />`, single-column `max-w-xl` mobile forms (Progress Notes / Breakdown Report), or clean `overflow-x-auto` shadcn `Table` (Payroll & Learner History).
- **Locked Status Badges**:
  - `emerald`: `COMPLETED`, `AVAILABLE`, `PAID`, `ON_DUTY`
  - `amber`: `ON_LEAVE`, `LATE_CANCELLED`, `IN_PROGRESS`
  - `red`: `BREAKDOWN`, `NO_SHOW`
  - `slate`: `SCHEDULED`, `DRAFT`
- **Speed Rule for Progress Notes**: Use crisp 1–5 pill selectors and concise optional note inputs so rating a lesson takes under 20 seconds on mobile.
- **Mandatory 3 States**: Every page MUST render **Loading** (shadcn `Skeleton`), **Empty** (1-line message), and **Error** (inline red alert + Retry button).

---

## 6. Mandatory Git & Regular Commit Rules (Surya)

> **Team Commitment**: Nandana, Sooraj, Surya, and Vrindha MUST all commit regularly so progress is transparent, rollbacks are easy, and GitHub reflects steady daily contributions.

### Your Branch Pattern
```bash
git checkout dev
git pull origin dev
git checkout -b feat/surya-<short-topic>
# Examples:
# feat/surya-instructor-timetable
# feat/surya-mobile-progress-notes
# feat/surya-breakdown-websocket-alert
# feat/surya-learner-history-view
```

### Commit Frequency Checklist
- [ ] **Commit every 45–90 minutes** or right after each discrete unit (1 endpoint, 1 skill-rating form, 1 TanStack hook, 1 WebSocket broadcast).
- [ ] **Minimum 2–3 clean commits per work session** — never bundle days of work into a single commit.
- [ ] **Push daily** at the end of every work session: `git push -u origin feat/surya-<topic>`.
- [ ] **Open small Pull Requests into `dev` every 1–2 days** and rebase on `origin/dev` before starting each session.

### Good Commit Message Examples
```bash
git commit -m "feat(instructor): add instructor timetable endpoint and day-view calendar"
git commit -m "feat(instructor): implement mobile post-lesson skill rating form"
git commit -m "feat(instructor): decrement enrollment quota and broadcast lesson.completed"
git commit -m "feat(instructor): add 1-tap breakdown alert with WebSocket broadcast"
git commit -m "fix(instructor): show previous instructor notes on learner history page"
```

---

## 7. Milestone Delivery Checklist

- [ ] **Milestone 1**: Instructor dashboard (today's lessons + sick leave toggle) & My Timetable (React Big Calendar)
- [ ] **Milestone 2**: Mobile post-lesson skill rating form + automatic quota countdown + `lesson.completed` WebSocket broadcast
- [ ] **Milestone 3**: Learner lookup & cross-instructor progress history view (highlighting weak skills like hill start / reverse parking)
- [ ] **Milestone 4**: 1-tap Vehicle Breakdown report with live WebSocket alert to Nandana (Owner/Admin)
- [ ] **Milestone 5**: Instructor teaching hours & monthly payroll viewer

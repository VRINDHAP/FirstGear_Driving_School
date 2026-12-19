# Member 2 Handbook — Staff & Tutor Portal (`staff`)

> **Role**: Driving Instructors (Tutors) & Front-Office Staff
> **Portal URL**: `/staff/*` | **API Prefix**: `/api/v1/staff/*` | **RBAC Role**: `STAFF` (`INSTRUCTOR` | `OFFICE`)
> **Read First**: [`../plan.md`](../plan.md)

---

## 1. Your Owned Files (Strict Boundary — Zero Merge Conflicts)

You own the full vertical slice for **Staff / Tutor**:

| Layer | Owned Paths |
| :--- | :--- |
| **Next.js Pages** | `frontend/src/app/staff/**` |
| **Frontend Feature Code** | `frontend/src/features/staff/**` (`components/`, `hooks/`, `api.ts`, `types.ts`) |
| **FastAPI Backend Module** | `backend/modules/staff/**` (`router.py`, `service.py`, `schemas.py`) |
| **Shared Coordination** | Do NOT edit `admin/`, `learner/`, or `parent/` folders. Coordinate in team chat before touching `backend/shared/models.py` or `frontend/src/components/ui/`. |

---

## 2. Pages & Features to Build (Mapped to FirstGear Scenes)

> **Mobile-First Requirement**: Instructors log lesson progress and report car breakdowns **from their phone** right after a lesson or at 6:15 AM by the roadside. Make `/staff/timetable`, `/staff/progress-notes`, and `/staff/breakdowns` thumb-friendly on mobile screens!

| Route | Key Capabilities | FirstGear Business Rule |
| :--- | :--- | :--- |
| `/staff/dashboard` | Today's assigned lessons (with pickup locations), pending follow-up enquiries, instructor shift status / quick "Mark Sick Leave" toggle, my hours taught this month | Scene 2 & Scene 3 |
| `/staff/enquiries` | Log new phone / walk-in / WhatsApp enquiries fast, schedule trial lessons, track follow-up notes | Scene 1: "A nervous beginner calls" |
| `/staff/admissions` | 1-click convert trial/enquiry to full course without re-typing details, upload learner KYC docs (ID, address proof, photo) to Supabase Storage, send digital enrollment signature link | Scene 1: Collect docs once, no re-entry |
| `/staff/learners` | Quick learner search bar, view complete history (past lessons, previous instructors' notes, weak skills, remaining quota, readiness for RTO test) | Scene 1 & Scene 3: Substitute instructor sees full context instantly |
| `/staff/timetable` | **React Big Calendar** daily/weekly schedule (filtered to instructor's lessons or office view), check-in/complete lesson, see home pickup address & vehicle assigned, live WebSocket updates | Scene 2: "The 7 AM rush" |
| `/staff/progress-notes` | Post-lesson mobile evaluation form: rate Steering, Clutch Control, Gear Shifting, Reverse Parking, Hill Start, Mirror/Indicators, Traffic Rules (1–5 stars) + remarks; auto-decrements course lesson quota | Scene 3: "Clutch, brake and the hill start" |
| `/staff/licence-tracking` | Update RTO licence pipeline stages (`DOCUMENTS_COLLECTED` → `LL_APPLIED` → `LL_ISSUED` → `DL_TEST_BOOKED` → `DL_PASSED`/`DL_FAILED`), view quiz readiness & 30-day/6-month alerts | Scene 4: "From learner's licence to test day" |
| `/staff/breakdowns` | Urgent **"Report Vehicle Breakdown"** button (select vehicle, location, description) → immediately marks vehicle `BREAKDOWN`, triggers WebSocket alert to Admin, shows affected upcoming lessons | Scene 5: "Car 7 won't start!" |
| `/staff/payments` | Record walk-in fee collection (Cash / Card / UPI), view learner remaining dues, print/share GST receipt | Scene 6: Partial payments & dues |

---

## 3. Backend API Endpoints (`backend/modules/staff/router.py`)

All routes require `Depends(require_roles(UserRole.STAFF, UserRole.ADMIN))`:

- `GET /api/v1/staff/dashboard` — Today's lessons, pending enquiries, monthly hours taught
- `PATCH /api/v1/staff/availability` — Toggle `is_on_leave` (alerts Admin if lessons need reassignment)
- `GET /api/v1/staff/enquiries` | `POST /enquiries` | `PATCH /enquiries/{id}`
- `POST /api/v1/staff/admissions/convert/{enquiry_id}` — Convert enquiry/trial → learner + enrollment + initial invoice
- `POST /api/v1/staff/learners/{id}/documents` — Upload KYC docs via Supabase Storage
- `GET /api/v1/staff/learners?q=...` | `GET /staff/learners/{id}/history`
- `GET /api/v1/staff/timetable` | `POST /lessons/{id}/complete`
- `POST /api/v1/staff/lessons/{id}/progress` — Save structured skill ratings + notes (broadcasts `lesson.completed`)
- `GET /api/v1/staff/licences` | `PATCH /licences/{id}/stage`
- `POST /api/v1/staff/vehicles/{id}/breakdown` — Report breakdown + broadcast `vehicle.breakdown` WebSocket event
- `POST /api/v1/staff/payments` — Record installment payment (Cash/Card/UPI)

---

## 4. TanStack Query Keys (`frontend/src/features/staff/hooks/`)

- `["staff", "dashboard"]`
- `["staff", "enquiries", filters]`
- `["staff", "learners", search]`
- `["staff", "learner-history", learnerId]`
- `["timetable", "staff", dateRange]`
- `["licences", "staff"]`
- `["vehicles", "staff"]`

---

## 5. Strict Minimal & Consistent UI Rules (Member 2)

> **Non-Negotiable**: Your Staff/Tutor pages MUST visually match Admin, Learner, and Parent portals identically. Follow the locked tokens in [`../plan.md`](../plan.md#8-strict-minimal--consistent-ui-standard-mandatory-across-all-4-portals).

- **Minimal, Clear & Mobile-First**: Instructors use `/staff/timetable`, `/staff/progress-notes`, and `/staff/breakdowns` on phones between lessons. Keep every screen uncluttered: `bg-slate-50` canvas, `bg-white border border-slate-200 rounded-lg` cards, `text-slate-900` headings, and `min-h-10` tap targets. **No gradients, no custom CSS files, no extra UI libraries.**
- **Standard Page Anatomy**:
  1. **Header**: `text-2xl font-semibold tracking-tight` title + 1-line subtitle; max **1 primary button** (or 1 red `destructive` button on `/staff/breakdowns`).
  2. **KPI Strip** (Dashboard): Max 3–4 compact cards (`Today's Lessons`, `Pending Enquiries`, `Hours Taught`) with `tabular-nums`.
  3. **Action / Filter Bar**: 1 search input + max 2 compact filters.
  4. **Main Surface**: Clean shadcn `Table` (`overflow-x-auto`), shared `<TimetableCalendar />`, or single-column `max-w-xl` mobile form with clear `<Label>`s.
- **Locked Status Badges**:
  - `emerald`: `COMPLETED`, `AVAILABLE`, `PAID`, `VERIFIED`
  - `amber`: `FOLLOW_UP`, `LATE_CANCELLED`, `ON_LEAVE`
  - `red`: `BREAKDOWN`, `NO_SHOW`, `OVERDUE`
  - `slate`: `SCHEDULED`, `NEW`, `PENDING`
- **Fast Post-Lesson Skill Form**: Use simple 1–5 pill/star selectors and short text areas — instructors must be able to complete a lesson log in under 20 seconds on mobile.
- **Required States**: Every query-driven page must implement **Loading** (shadcn `Skeleton`), **Empty** (clean 1-line message + CTA), and **Error** (inline red alert + Retry).

---

## 6. Mandatory Git & Regular Commit Rules (Member 2)

> **Team Commitment**: All 4 members MUST commit regularly so progress is transparent, rollbacks are safe, and GitHub commit history reflects steady contribution.

### Your Branch Pattern
```bash
git checkout dev
git pull origin dev
git checkout -b feat/staff-<short-topic>
# Examples:
# feat/staff-enquiry-to-admission
# feat/staff-mobile-progress-form
# feat/staff-breakdown-alert
# feat/staff-licence-stage-updater
```

### Commit Frequency Checklist
- [ ] **Commit every 45–90 minutes** or immediately after each finished piece (1 form, 1 endpoint, 1 hook, 1 validation rule).
- [ ] **Minimum 2–3 clean commits per work session** — NEVER bundle an entire week's work into a single commit.
- [ ] **Push your branch daily** to GitHub: `git push -u origin feat/staff-<topic>`.
- [ ] **Open small Pull Requests into `dev` every 1–2 days** and request review from a teammate.
- [ ] **Sync with `dev` before starting each session**: `git fetch origin && git rebase origin/dev`.

### Good Commit Message Examples
```bash
git commit -m "feat(staff): add enquiry creation and trial booking endpoints"
git commit -m "feat(staff): build 1-click trial-to-enrollment admission wizard"
git commit -m "feat(staff): create mobile-friendly post-lesson skill rating form"
git commit -m "feat(staff): broadcast WebSocket event on urgent vehicle breakdown"
git commit -m "fix(staff): decrement enrollment remaining lessons on lesson completion"
```

---

## 7. Milestone Delivery Checklist

- [ ] **Milestone 1**: Staff/Tutor responsive shell, Today's dashboard, Enquiries intake & Trial booking
- [ ] **Milestone 2**: 1-click Admissions conversion, Supabase Storage KYC uploads, Learner quick-search & history
- [ ] **Milestone 3**: React Big Calendar instructor timetable, Post-lesson skill rating form & quota countdown
- [ ] **Milestone 4**: Instant Vehicle Breakdown reporting (with WebSocket broadcast) & Sick Leave toggle
- [ ] **Milestone 5**: RTO licence stage tracking (with quiz readiness view) & Walk-in payment recording

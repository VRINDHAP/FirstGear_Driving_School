# FirstGear Driving School — Master Architecture & Team Plan

> **Single Source of Truth** for all 4 developers building the FirstGear Driving School Management System (Pune).
> Read this file completely before writing your first line of code, then open your dedicated guide in `docs/`.

---

## 1. Problem Overview & Business Rules (FirstGear, Pune)

FirstGear trains ~120 new learners/month using **12 dual-control cars**, **6 scooters**, and **10 instructors** (morning & evening shifts, 6:00 AM – 8:00 PM).

### 1.1 Courses & Pricing
| Course Code | Course Name | Fee (INR) | Practical Lessons | Duration / Lesson | Extras Included |
| :--- | :--- | ---: | ---: | ---: | :--- |
| `TWO_WHEELER` | Two-Wheeler | ₹3,500 | 10 | 30 min | Scooter + Road signs class |
| `CAR_LEARNER` | Car Learner | ₹7,500 | 20 | 45 min | Dual-control car + Home pick-up + Theory + 4 simulator sessions |
| `CAR_LICENCE` | Car + Licence | ₹10,500 | 20 | 45 min | Everything in Car Learner + RTO forms + Test booking + Test-day car |
| `REFRESHER` | Refresher | ₹700 / lesson | Pay-per-lesson | 60 min | Confidence lessons for existing licence holders |

### 1.2 Non-Negotiable System Rules
1. **Trial-to-Enrollment Continuity**: Nervous beginners can book a trial lesson; converting to a full course reuses enquiry data without re-entry. KYC (ID proof, address proof, photo) is uploaded once to Supabase Storage, and the enrollment form is signed digitally on mobile.
2. **Zero Double-Booking**: Two lessons (`SCHEDULED` or `IN_PROGRESS`) must **never** overlap for the same `instructor_id` OR the same `vehicle_id`. Enforced in FastAPI service logic AND PostgreSQL constraints.
3. **Shift & Preference Matching**: Operating hours `06:00–20:00`. Morning shift `06:00–13:00`, Evening shift `13:00–20:00`. Respect `needs_pickup` and `prefers_female_instructor`. Exclude instructors marked `ON_LEAVE` and vehicles in `MAINTENANCE` or `BREAKDOWN`.
4. **Automatic Quota Countdown & 3-Hour Cancellation Rule**:
   - Every completed lesson decrements `lessons_remaining`.
   - Cancelling `< 3 hours` before `start_time` sets status = `LATE_CANCELLED` and **still deducts 1 lesson**.
   - Cancelling `>= 3 hours` before `start_time` sets status = `CANCELLED` and restores the quota.
   - Lessons booked after quota hits `0` are billed as Extra Lessons (`₹450 / lesson`).
5. **Continuous Progress Tracking**: After every lesson, the instructor records structured skill ratings (`1–5`) for Steering, Clutch Control, Gear Shifting, Reverse Parking, Hill Start, Mirror/Indicators, and Traffic Awareness + remarks. Visible immediately to any substitute instructor AND to the linked Parent.
6. **RTO Licence Lifecycle Rules**:
   - Stages: `DOCUMENTS_PENDING` → `DOCUMENTS_COLLECTED` → `LL_APPLIED` → `LL_TEST_SCHEDULED` → `LL_ISSUED` → `DL_ELIGIBLE` → `DL_TEST_BOOKED` → `DL_PASSED` / `DL_FAILED`.
   - **30-Day Wait Rule**: `dl_eligible_date = ll_issue_date + 30 days`. Cannot book RTO Driving Test before this date.
   - **6-Month Expiry Rule**: `ll_expiry_date = ll_issue_date + 6 months`. Flag warnings at 30, 14, and 7 days prior to expiry.
   - **Same Car on Test Day**: Reserve the learner's most-practised car (`primary_vehicle_id`) for RTO test day.
   - **Post-Test Actions**: If `DL_FAILED`, prompt extra lessons + retest booking. If `DL_PASSED`, trigger review request + next-course offer.
7. **Fleet Breakdowns & Fine Traceability**:
   - Track RC, Insurance, PUC, Service Due Dates, Fuel Logs, and Repair Costs per vehicle.
   - Breakdown report immediately broadcasts a WebSocket alert (`vehicle.breakdown`) to Admin/Staff and lists affected lessons for 1-click reassignment to an available vehicle + learner notification.
   - Traffic fine lookup takes `(vehicle_id, incident_timestamp)` and matches the exact lesson/instructor active at that time.
8. **GST Billing & Instructor Payroll**:
   - Invoices separate **School Course/Lesson Fees** (taxable at 18% GST: 9% CGST + 9% SGST) from **Government RTO Licence Fees** (0% GST pass-through).
   - Supports partial/installment payments (e.g., 50% on joining, 50% before RTO test) via `CASH`, `CARD`, or `UPI`.
   - Instructor payroll computes monthly payout from actual completed lesson minutes (`completed_hours * hourly_rate`).

---

## 2. Repository Folder Structure (Next.js + FastAPI Monorepo)

```text
FirstGear_Driving_School/
├── plan.md                         # Master plan (THIS FILE)
├── README.md                       # Setup & team index
├── .env.example                    # Shared environment variable reference
├── .gitignore
│
├── docs/                           # Personalized developer handbooks & commit schedules
│   ├── nandhana-owner.md           # Nandhana: Owner / Admin Portal + Admin API
│   ├── sooraj-learner.md           # Sooraj: Learner Portal + Learner API
│   ├── surya-instructor.md         # Surya: Instructor Portal + Instructor API
│   └── vrindha-staff-parent.md     # Vrindha: Staff / Tutor Desk + Parent Portal & APIs
│
├── frontend/                       # Next.js (App Router) + TS + Tailwind + shadcn/ui
│   ├── plan.md                     # Frontend engineering & strict UI standards
│   ├── package.json
│   ├── next.config.ts
│   ├── tsconfig.json
│   ├── components.json             # shadcn/ui registry config
│   ├── public/assets/
│   └── src/
│       ├── middleware.ts           # JWT + Role route guard (/admin, /learner, /instructor, /staff, /parent)
│       ├── app/
│       │   ├── layout.tsx          # Root providers (TanStack Query, WebSocket)
│       │   ├── page.tsx            # Landing / Portal directory
│       │   ├── (auth)/             # Shared login & trial/registration pages
│       │   ├── admin/              # [NANDHANA] /admin/* Owner & Operations pages
│       │   ├── learner/            # [SOORAJ]   /learner/* Student pages
│       │   ├── instructor/         # [SURYA]    /instructor/* Driving Instructor pages
│       │   ├── staff/              # [VRINDHA]  /staff/* Office Staff & Tutor Desk pages
│       │   └── parent/             # [VRINDHA]  /parent/* Parent / Guardian pages
│       ├── features/               # Strictly isolated domain code per member
│       │   ├── admin/              # [NANDHANA] components/, hooks/, api.ts, types.ts
│       │   ├── learner/            # [SOORAJ]   components/, hooks/, api.ts, types.ts
│       │   ├── instructor/         # [SURYA]    components/, hooks/, api.ts, types.ts
│       │   ├── staff/              # [VRINDHA]  components/, hooks/, api.ts, types.ts
│       │   └── parent/             # [VRINDHA]  components/, hooks/, api.ts, types.ts
│       ├── components/
│       │   ├── ui/                 # Shared shadcn/ui primitives
│       │   ├── shared/             # PortalShell, TimetableCalendar
│       │   └── providers/          # AppProviders (TanStack Query + WebSocket)
│       ├── lib/                    # api-client.ts, websocket.ts, supabase.ts, auth.ts, utils.ts
│       └── types/shared.ts         # Shared DTOs & enums
│
├── backend/                        # FastAPI + SQLAlchemy + Alembic + WebSockets
│   ├── plan.md                     # Backend engineering standards
│   ├── main.py                     # App factory, CORS, routers, WebSocket mount
│   ├── config.py                   # Pydantic Settings
│   ├── database.py                 # SQLAlchemy engine & SessionLocal
│   ├── requirements.txt
│   ├── alembic.ini
│   ├── alembic/                    # Database migrations
│   ├── core/
│   │   ├── security.py             # JWT tokens & bcrypt hashing
│   │   ├── dependencies.py         # get_db, get_current_user
│   │   ├── permissions.py          # require_roles(UserRole.ADMIN, ...)
│   │   ├── storage.py              # Supabase Storage upload/signed URL service
│   │   └── websocket.py            # Live ConnectionManager (bookings, breakdowns, progress)
│   ├── shared/
│   │   ├── models.py               # All SQLAlchemy ORM tables (single source of truth)
│   │   ├── schemas.py              # Shared Pydantic schemas & enums
│   │   └── utils.py                # GST math, 3h cancellation, 30d/6m licence helpers
│   └── modules/
│       ├── auth/                   # Shared login, register, /me
│       ├── admin/                  # [NANDHANA] router.py, service.py, schemas.py
│       ├── learner/                # [SOORAJ]   router.py, service.py, schemas.py
│       ├── instructor/             # [SURYA]    router.py, service.py, schemas.py
│       ├── staff/                  # [VRINDHA]  router.py, service.py, schemas.py
│       └── parent/                 # [VRINDHA]  router.py, service.py, schemas.py
│
└── database/
    ├── schema.sql                  # Full PostgreSQL DDL (Supabase-compatible)
    └── seed.sql                    # Realistic FirstGear Pune seed dataset
```

---

## 3. Shared Roles & RBAC Matrix

Enum `UserRole`:
- `ADMIN` — **Nandhana**: School Owner / Operations Manager (`/admin/*`, `/api/v1/admin/*`)
- `LEARNER` — **Sooraj**: Enrolled / Trial Student (`/learner/*`, `/api/v1/learner/*`)
- `INSTRUCTOR` — **Surya**: Driving Instructor (`/instructor/*`, `/api/v1/instructor/*`)
- `STAFF` — **Vrindha**: Office Staff / Tutor Desk (`/staff/*`, `/api/v1/staff/*`)
- `PARENT` — **Vrindha**: Linked Parent / Guardian (`/parent/*`, `/api/v1/parent/*`)

| Resource | ADMIN (Nandhana) | INSTRUCTOR (Surya) | STAFF (Vrindha) | LEARNER (Sooraj) | PARENT (Vrindha) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Enquiries & Admissions | CRUD | — | CRUD | Create (Trial) | Read (Own child) |
| Learners & KYC | CRUD / Verify | Read History | Read / Upload | Read / Update Self | Read Linked Child |
| Timetable / Lessons | CRUD + Reassign | View / Start / Complete | View / Assist | View / Book / Reschedule Self | Read Linked Child |
| Progress Skill Logs | Read | Create / Read | Read | Read Self | Read Linked Child |
| Road-Sign Quiz | CRUD Questions | Read Readiness | Read Readiness | Take Quiz / History | Read Scores |
| Vehicles & Fleet | CRUD + Costs + Fines | Report Breakdown | Read | Read Assigned Vehicle | — |
| RTO Licences | CRUD + Alerts | — | Update Stages | Read Self + Review | Read Linked Child |
| Invoices & Payments | CRUD + Reports | — | Record Payment | View / Pay Own Invoices | View / Pay Child Invoices |
| Instructor Payroll | CRUD + Generate | Read Own Payout | — | — | — |

---

## 4. API Contract Conventions

- **Base URL**: `/api/v1`
- **Auth Header**: `Authorization: Bearer <access_token>`
- **Response Envelope** (standardized across all 4 modules):
  ```json
  {
    "success": true,
    "message": "Lesson booked successfully",
    "data": { }
  }
  ```
- **Error Envelope**:
  ```json
  {
    "success": false,
    "error": {
      "code": "SLOT_CONFLICT",
      "detail": "Instructor already has a lesson from 07:00 to 07:45."
    }
  }
  ```
- **Route Prefixes**:
  - `/api/v1/auth/*` — Shared Authentication
  - `/api/v1/admin/*` — Nandhana (Owner / Admin)
  - `/api/v1/learner/*` — Sooraj (Learner)
  - `/api/v1/instructor/*` — Surya (Instructor)
  - `/api/v1/staff/*` — Vrindha (Staff / Tutor Desk)
  - `/api/v1/parent/*` — Vrindha (Parent Portal)

---

## 5. Real-Time WebSocket Events (`/ws?token=<jwt>`)

All 4 portals connect through `frontend/src/lib/websocket.ts` and invalidate matching TanStack Query keys when events arrive:

| Event Type | Triggered By | Consumed By | TanStack Query Keys Invalidated |
| :--- | :--- | :--- | :--- |
| `lesson.booked` | Learner / Staff / Admin | All connected portals | `["timetable"]`, `["lessons"]`, `["slots"]` |
| `lesson.rescheduled` | Learner / Staff / Admin | All connected portals | `["timetable"]`, `["lessons"]`, `["slots"]` |
| `lesson.cancelled` | Learner / Staff / Admin | All connected portals | `["timetable"]`, `["lessons"]`, `["enrollment"]` |
| `lesson.completed` | Staff (Instructor) | Learner, Parent, Admin | `["lessons"]`, `["progress"]`, `["attendance"]` |
| `vehicle.breakdown` | Staff (Instructor) | Admin, Staff, affected Learners | `["vehicles"]`, `["timetable"]`, `["alerts"]` |
| `vehicle.reassigned` | Admin / Staff | Affected Learners, Instructor, Parent | `["timetable"]`, `["lessons"]`, `["notifications"]` |
| `licence.updated` | Admin / Staff | Learner, Parent | `["licences"]`, `["dashboard"]` |
| `payment.recorded` | Admin / Staff / Learner / Parent | Admin, Learner, Parent | `["invoices"]`, `["payments"]`, `["reports"]` |

---

## 6. Database Schema Summary (Supabase PostgreSQL)

All tables live in `database/schema.sql` and `backend/shared/models.py`:
1. `users` — Auth credentials, role (`ADMIN`, `STAFF`, `LEARNER`, `PARENT`), phone, gender, `is_active`
2. `instructors` — Staff profile (`staff_type`: `INSTRUCTOR`/`OFFICE`), shift (`MORNING`/`EVENING`), `hourly_rate`, `vehicle_types`, `is_on_leave`
3. `courses` — The 4 courses + pricing, lesson count, duration, simulator sessions
4. `enquiries` — Calls/walk-ins/WhatsApp leads, vehicle preference, trial status, follow-up date, `converted_learner_id`
5. `learners` — Learner profile, `parent_id`, pickup address, `prefers_female_instructor`, KYC storage URLs (ID, address proof, photo, digital signature), `primary_vehicle_id`
6. `enrollments` — Links learner to course, `total_lessons`, `lessons_completed`, `lessons_remaining`, status
7. `vehicles` — 12 cars + 6 scooters, registration, `dual_control`, status (`AVAILABLE`/`MAINTENANCE`/`BREAKDOWN`), insurance/PUC/service expiry dates
8. `lessons` — Timetable slots (`start_time`, `end_time`, `instructor_id`, `vehicle_id`, `learner_id`, `enrollment_id`, `lesson_type`, `status`, `is_extra_lesson`, `cancelled_at`)
9. `lesson_progress` — Per-lesson skill ratings (`steering`, `clutch_control`, `gear_shifting`, `reverse_parking`, `hill_start`, `traffic_rules`), overall score, notes
10. `road_sign_questions` & `quiz_attempts` — Learner mock tests & readiness tracking
11. `licence_applications` — Pipeline stage, `ll_number`, `ll_issue_date`, `dl_eligible_date`, `ll_expiry_date`, `dl_test_date`, `test_vehicle_id`, `test_result`, `review_rating`
12. `vehicle_logs` — Fuel logs, maintenance/service costs, breakdown incidents (`log_type`, `amount`, `odometer_km`, `resolved`)
13. `traffic_fines` — Challan number, `vehicle_id`, `incident_time`, auto-traced `lesson_id` & `instructor_id`, amount, paid status
14. `invoices` & `payments` — Split `school_fee`, `gst_amount` (18%), `govt_rto_fee` (0% GST), `total_amount`, `amount_paid`, `balance_due`, payment mode (`CASH`/`CARD`/`UPI`)
15. `instructor_payroll` — Monthly period, `total_lessons`, `total_hours`, `hourly_rate`, `gross_pay`, `status`
16. `notifications` — Reminders (24h lesson, LL expiry, vehicle insurance/service, breakdown reassignment)

---

## 7. Team Git Workflow & Mandatory Regular Commit Policy

### 7.1 Branch Strategy
```text
main (protected — deployable production only)
 └── dev (integration branch — merge PRs here daily)
      ├── feat/nandhana-<feature>  (Nandhana — Owner / Admin)
      ├── feat/sooraj-<feature>    (Sooraj   — Learner)
      ├── feat/surya-<feature>     (Surya    — Instructor)
      └── feat/vrindha-<feature>   (Vrindha  — Staff / Tutor Desk & Parent)
```

### 7.2 Regular Commit Rules (Strictly Enforced for All 4 Members)
1. **Commit Early & Often**: Every member **MUST** commit regularly — at least **every 45–90 minutes** of active work or after each small logical unit (e.g., one endpoint, one TanStack hook, one UI page/card, one bug fix). Never hold 20+ modified files in a single giant commit at the end of the day!
2. **Push Daily**: Push your feature branch to GitHub at the end of every work session so teammates can track progress and CI/reviews stay continuous.
3. **Pull `dev` Before Starting**: Run `git fetch origin && git rebase origin/dev` (or merge `origin/dev`) at the start of every session.
4. **Conventional Commit Format**:
   - `feat(admin): add vehicle breakdown reassignment endpoint` *(Nandhana)*
   - `feat(learner): add React Big Calendar self-booking view` *(Sooraj)*
   - `feat(instructor): implement mobile post-lesson skill rating form` *(Surya)*
   - `feat(staff): add 1-click trial-to-admission conversion endpoint` *(Vrindha)*
   - `feat(parent): display child attendance and licence countdown` *(Vrindha)*
5. **Strict File Ownership (Zero Merge Conflicts)**:
   - Edit ONLY your assigned portal (`frontend/src/app/<role>/`, `frontend/src/features/<role>/`) and backend module (`backend/modules/<role>/`).
   - If you need a change in shared files (`backend/shared/models.py`, `backend/core/`, `frontend/src/components/ui/`, `frontend/src/lib/`), announce it in team chat and open a small, dedicated `chore(shared): ...` PR first!

---

## 8. Strict Minimal & Consistent UI Standard (Mandatory Across All 4 Portals)

> **Zero Visual Drift Rule**: All 4 portals (`Admin`, `Staff/Tutor`, `Learner`, `Parent`) MUST look and feel like **one unified, minimal, functional product**. Every member must strictly follow these UI rules — no custom themes, no bright gradients, no visual clutter.

### 8.1 Core Visual Tokens (Locked for All 4 Members)
- **Canvas Background**: `bg-slate-50`
- **Card / Panel / Table Surface**: `bg-white border border-slate-200 rounded-lg shadow-sm`
- **Primary Action Color**: `bg-blue-600 hover:bg-blue-700 text-white` (shadcn `Button` default variant — max **1 primary button** per screen header/modal)
- **Text Hierarchy**:
  - Headings / Values: `text-slate-900`
  - Body / Descriptions: `text-slate-600`
  - Muted / Meta / Timestamps: `text-slate-500`
- **Semantic Status Badges (ONLY these 4 styles across the entire app)**:
  - **Success** (`AVAILABLE`, `COMPLETED`, `PAID`, `DL_PASSED`, `VERIFIED`): `bg-emerald-50 text-emerald-700 border-emerald-200`
  - **Warning** (`EXPIRING`, `PARTIAL`, `LATE_CANCELLED`, `MAINTENANCE`): `bg-amber-50 text-amber-700 border-amber-200`
  - **Danger** (`BREAKDOWN`, `OVERDUE`, `DL_FAILED`, `NO_SHOW`): `bg-red-50 text-red-700 border-red-200`
  - **Neutral** (`SCHEDULED`, `NEW`, `DRAFT`, `PENDING`): `bg-slate-100 text-slate-700 border-slate-200`

### 8.2 Standard Page Anatomy (Every Page Must Follow This Structure)
1. **Header Row**: `flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between`
   - Left: Page title (`text-2xl font-semibold tracking-tight text-slate-900`) + 1-line subtitle (`text-sm text-slate-500`).
   - Right: At most 1 primary CTA button (and optional secondary `outline` button).
2. **KPI Strip** *(when applicable)*: Max 4 equal cards (`grid gap-4 sm:grid-cols-2 lg:grid-cols-4`), each showing label (`text-xs font-medium text-slate-500`), numeric metric (`text-2xl font-bold tabular-nums text-slate-900`), and 1 short helper line.
3. **Toolbar / Filters** *(list & calendar pages)*: Single horizontal row with 1 search input + max 2–3 compact filter selects.
4. **Primary Surface**: Clean `Card` wrapping a shadcn `Table` (inside `overflow-x-auto`), `TimetableCalendar`, form (`max-w-xl`), or timeline.

### 8.3 Non-Negotiable UI Guardrails
- **Component Library**: Use **ONLY** `shadcn/ui` primitives (`src/components/ui/`) + `lucide-react` icons (`h-4 w-4`). Never install MUI, AntD, Chakra, Bootstrap, or write custom `.css` files.
- **Spacing**: Page vertical rhythm `space-y-6`, grid gaps `gap-4`, card padding `p-5` or `p-6`.
- **Mandatory 3 States**: Every query-backed view MUST render a clean **Loading** (`Skeleton`), **Empty** (1-line message + action), and **Error** (`bg-red-50` alert + Retry button) state.
- **No Decoration**: No background gradients, no glassmorphism, no heavy shadows, no decorative animations, no unrequested widgets. Clarity and speed of use come first.
- **Formatting**: Format all currency with `formatINR()` (`₹7,500`) and align numeric columns right with `tabular-nums`.

---

## 9. Shared Environment Variables & Coding Standards

- **TypeScript**: `strict: true`, no `any`. Use shared interfaces from `frontend/src/types/shared.ts`.
- **Styling**: Tailwind CSS + shadcn/ui components only (no raw CSS files except `globals.css` and React Big Calendar theme overrides).
- **Data Fetching**: All API reads/mutations MUST go through TanStack Query (`useQuery` / `useMutation`) inside `frontend/src/features/<role>/hooks/`.
- **Python**: Type hints everywhere, Pydantic v2 schemas, SQLAlchemy 2.0 `select()` syntax, thin routers + logic in `service.py`.
- **Currency & Timezone**: All monetary amounts stored as `NUMERIC(10, 2)` in **INR (₹)**. All timestamps stored as `TIMESTAMPTZ` in UTC and rendered in `Asia/Kolkata (IST)`.

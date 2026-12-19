# Member 1 Handbook — Admin Portal & Operations (`admin`)

> **Role**: School Owner & Operations Administrator
> **Portal URL**: `/admin/*` | **API Prefix**: `/api/v1/admin/*` | **RBAC Role**: `ADMIN`
> **Read First**: [`../plan.md`](../plan.md)

---

## 1. Your Owned Files (Strict Boundary — Zero Merge Conflicts)

You own the full vertical slice for **Admin**:

| Layer | Owned Paths |
| :--- | :--- |
| **Next.js Pages** | `frontend/src/app/admin/**` |
| **Frontend Feature Code** | `frontend/src/features/admin/**` (`components/`, `hooks/`, `api.ts`, `types.ts`) |
| **FastAPI Backend Module** | `backend/modules/admin/**` (`router.py`, `service.py`, `schemas.py`) |
| **Shared Coordination** | Do NOT edit `staff/`, `learner/`, or `parent/` folders. Coordinate in team chat before touching `backend/shared/models.py` or `frontend/src/components/ui/`. |

---

## 2. Pages & Features to Build (Mapped to FirstGear Scenes)

| Route | Key Capabilities | FirstGear Business Rule |
| :--- | :--- | :--- |
| `/admin/dashboard` | Live KPI cards (Today / Week / Month), revenue vs dues, active breakdowns, expiring licences, upcoming vehicle renewals | Scene 6: "The owner, at the end of the month" |
| `/admin/enquiries` | Full enquiry CRM (Call / Walk-in / WhatsApp), filter by status, assign follow-ups, 1-click convert trial → enrollment, conversion rate metrics | Scene 1: "A nervous beginner calls" |
| `/admin/learners` | Searchable learner directory, KYC verification (Supabase Storage previews), digital signature viewer, full lesson & payment history | Scene 1 & Scene 3 |
| `/admin/timetable` | **React Big Calendar** master schedule across all 10 instructors & 18 vehicles (12 cars + 6 scooters), drag/reassign slots, mark instructor leave, live WebSocket updates | Scene 2: "The 7 AM rush" (Zero double-booking) |
| `/admin/vehicles` | Fleet registry (status, dual-control, RC/Insurance/PUC docs in Supabase Storage), fuel & service cost logs, breakdown frequency leaderboard, **1-click breakdown lesson reassignment**, **Traffic Fine Driver Trace** (vehicle + timestamp → driver) | Scene 5: "Car 7 won't start!" |
| `/admin/licences` | RTO pipeline board (`DOCUMENTS_PENDING` → `DL_PASSED`), 30-day wait tracker, 6-month LL expiry alert banner (30/14/7 days), test-day same-car reservation | Scene 4: "From learner's licence to test day" |
| `/admin/payments` | GST-compliant invoice generator (18% GST on school fee, **separate 0% GST govt RTO fee**), installment tracking (Cash/Card/UPI), outstanding dues list | Scene 6: Split GST + Dues |
| `/admin/payroll` | Monthly instructor payroll auto-computed from completed lesson hours × hourly rate, approve & mark paid | Scene 6: Pay instructors for hours taught |
| `/admin/reports` | Owner analytics (Today/Week/Month): income per course, vehicle running cost, first-try RTO pass rate, enquiry-to-enrollment conversion rate + CSV/PDF export | Scene 6: Shareable owner reports |

---

## 3. Backend API Endpoints (`backend/modules/admin/router.py`)

All routes require `Depends(require_roles(UserRole.ADMIN))`:

- `GET /api/v1/admin/dashboard?period=today|week|month` — KPI summary + active alerts
- `GET /api/v1/admin/enquiries` | `POST` | `PATCH /{id}` | `POST /{id}/convert`
- `GET /api/v1/admin/learners` | `GET /{id}` | `PATCH /{id}/verify-kyc`
- `GET /api/v1/admin/timetable` | `POST /lessons` | `PATCH /lessons/{id}/reassign`
- `GET /api/v1/admin/vehicles` | `POST` | `PATCH /{id}` | `POST /{id}/logs` | `POST /{id}/reassign-breakdown`
- `POST /api/v1/admin/fines/trace` — Trace fine by `vehicle_id` + `incident_time`
- `GET /api/v1/admin/licences` | `PATCH /{id}` | `GET /licences/expiring`
- `GET /api/v1/admin/invoices` | `POST /invoices` | `POST /invoices/{id}/payments` | `GET /dues`
- `GET /api/v1/admin/payroll?month=YYYY-MM` | `POST /payroll/generate` | `PATCH /payroll/{id}/pay`
- `GET /api/v1/admin/reports/summary?period=today|week|month`

**WebSocket Broadcasts to Trigger**:
- `vehicle.reassigned` when moving lessons off a broken-down vehicle
- `lesson.rescheduled` / `lesson.booked` on timetable edits
- `licence.updated` on stage changes
- `payment.recorded` on invoice payment confirmation

---

## 4. TanStack Query Keys (`frontend/src/features/admin/hooks/`)

Standardize your query keys so WebSocket updates automatically refresh your views:
- `["admin", "dashboard", period]`
- `["admin", "enquiries", filters]`
- `["admin", "learners", search]`
- `["timetable", dateRange]`
- `["vehicles"]`, `["vehicles", vehicleId, "logs"]`
- `["licences", stage]`
- `["invoices", status]`, `["payroll", month]`, `["reports", period]`

---

## 5. Strict Minimal & Consistent UI Rules (Member 1)

> **Non-Negotiable**: Your Admin pages MUST visually match Staff, Learner, and Parent portals identically. Follow the locked tokens in [`../plan.md`](../plan.md#8-strict-minimal--consistent-ui-standard-mandatory-across-all-4-portals).

- **Minimal & Functional First**: Use `bg-slate-50` page canvas, `bg-white border border-slate-200 rounded-lg` cards, `text-slate-900` headings, and `text-slate-500` helper text. **No gradients, no dark-mode overrides, no custom CSS files, no decorative widgets.**
- **Standard Page Anatomy**:
  1. **Header**: `text-2xl font-semibold tracking-tight` title + 1-line subtitle on left; max **1 primary blue button** on right (e.g., `+ Add Vehicle`, `+ Generate Payroll`).
  2. **KPI Strip** (Dashboard / Reports / Payments): Max 4 cards in `grid gap-4 sm:grid-cols-2 lg:grid-cols-4` using `tabular-nums` and `formatINR()`.
  3. **Filter Bar**: Compact single row (1 search input + max 2–3 dropdowns like Period / Status).
  4. **Data Surface**: Clean shadcn `Table` wrapped in `overflow-x-auto` or shared `<TimetableCalendar />`.
- **Locked Status Badges**:
  - `emerald`: `AVAILABLE`, `PAID`, `DL_PASSED`, `CONVERTED`
  - `amber`: `MAINTENANCE`, `PARTIAL`, `EXPIRING_SOON`, `FOLLOW_UP`
  - `red`: `BREAKDOWN`, `OVERDUE`, `DL_FAILED`
  - `slate`: `SCHEDULED`, `NEW`, `DRAFT`
- **Dense Admin Data Without Clutter**: Keep table rows scannable (max 6–7 columns; move secondary details into a clean shadcn `Dialog` or side drawer). Right-align all ₹ currency and numeric columns (`text-right tabular-nums`).
- **Required States**: Every view must handle **Loading** (shadcn `Skeleton`), **Empty** (1-line prompt + action), and **Error** (inline red banner + Retry button).

---

## 6. Mandatory Git & Regular Commit Rules (Member 1)

> **Team Commitment**: All 4 members MUST commit regularly so progress is transparent, rollbacks are safe, and GitHub commit history reflects steady contribution.

### Your Branch Pattern
```bash
git checkout dev
git pull origin dev
git checkout -b feat/admin-<short-topic>
# Examples:
# feat/admin-dashboard-kpis
# feat/admin-fleet-breakdown-reassign
# feat/admin-gst-invoicing
# feat/admin-instructor-payroll
```

### Commit Frequency Checklist
- [ ] **Commit every 45–90 minutes** or right after finishing each discrete unit (1 API endpoint, 1 service function, 1 TanStack hook, 1 UI table/modal, or 1 bug fix).
- [ ] **Minimum 2–3 clean commits per work session** — NEVER wait until the end of the sprint to make one huge commit.
- [ ] **Push your branch at the end of every work session**: `git push -u origin feat/admin-<topic>`.
- [ ] **Open small Pull Requests into `dev` every 1–2 days** so teammates get your updates early.
- [ ] **Rebase/pull from `dev` daily** before starting new work.

### Good Commit Message Examples
```bash
git commit -m "feat(admin): add GST split calculation in invoice service"
git commit -m "feat(admin): implement traffic fine driver lookup endpoint"
git commit -m "feat(admin): build vehicles table with expiry warning badges"
git commit -m "feat(admin): wire 1-click breakdown reassignment with WebSocket broadcast"
git commit -m "fix(admin): prevent overlapping vehicle assignment during reassignment"
```

---

## 7. Milestone Delivery Checklist

- [ ] **Milestone 1**: Admin layout + sidebar, Dashboard KPIs, Enquiries CRUD & Trial-to-Enrollment conversion
- [ ] **Milestone 2**: Master React Big Calendar timetable, Learners directory & KYC verification
- [ ] **Milestone 3**: Fleet registry, Fuel/Service logs, Breakdown 1-click reassignment, Traffic fine driver trace
- [ ] **Milestone 4**: RTO Licence pipeline & expiry alerts, GST split billing & dues tracker
- [ ] **Milestone 5**: Instructor payroll calculation, Owner analytics & CSV/PDF report export

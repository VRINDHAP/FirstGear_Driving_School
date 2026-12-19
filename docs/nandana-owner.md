# Nandana's Handbook — Owner / Admin Portal (`admin`)

> **Developer**: **Nandana**
> **Role Owned**: School Owner & Operations Administrator
> **Portal URL**: `/admin/*` | **API Prefix**: `/api/v1/admin/*` | **RBAC Role**: `ADMIN`
> **Read First**: [`../plan.md`](../plan.md)

---

## 1. Your Owned Files (Strict Boundary — Zero Merge Conflicts)

| Layer | Owned Paths (Nandana Only) |
| :--- | :--- |
| **Next.js Pages** | `frontend/src/app/admin/**` |
| **Frontend Feature Code** | `frontend/src/features/admin/**` (`components/`, `hooks/`, `api.ts`, `types.ts`) |
| **Express Backend Module** | `backend/src/modules/admin/**` (`admin.routes.js`, `admin.controller.js`, `admin.service.js`) |
| **Do NOT Touch Without PR** | `learner/` (Sooraj), `instructor/` (Surya), `staff/` & `parent/` (Vrindha), `database/schema.sql`, `frontend/src/components/ui/`. |

---

## 2. Pages & Features to Build (Mapped to FirstGear Scenes)

| Route | Key Capabilities | FirstGear Business Rule |
| :--- | :--- | :--- |
| `/admin/dashboard` | Live owner KPI cards (Today / Week / Month): total revenue, outstanding dues, active learners, fleet status, urgent breakdown alerts, expiring LL alerts | Scene 6: "The owner, at the end of the month" |
| `/admin/enquiries` | Full enquiry pipeline overview (Call / Walk-in / WhatsApp), conversion funnel tracking, staff assignment, override conversion | Scene 1: "A nervous beginner calls" |
| `/admin/learners` | Master learner directory, final KYC verification toggle (Supabase Storage docs & digital signature previews), complete course & payment history | Scene 1 & Scene 3 |
| `/admin/timetable` | **React Big Calendar** master schedule across all 10 instructors & 18 vehicles (12 cars + 6 scooters), override/reassign slots, approve instructor leave, live WebSocket updates | Scene 2: "The 7 AM rush" (Zero double-booking) |
| `/admin/vehicles` | Fleet registry (12 dual-control cars + 6 scooters, RC/Insurance/PUC papers in Supabase Storage), fuel/service/repair cost logs, **breakdown leaderboard ("which cars keep breaking down")**, **1-click breakdown lesson reassignment**, **Traffic Fine Driver Trace** (vehicle + timestamp → exact instructor/lesson) | Scene 5: "Car 7 won't start!" |
| `/admin/licences` | RTO pipeline overview (`DOCUMENTS_PENDING` → `DL_PASSED`), 30-day wait & 6-month LL expiry alert banner (30/14/7 days), test-day same-car reservation | Scene 4: "From learner's licence to test day" |
| `/admin/payments` | GST-compliant invoice generator (**18% GST on school fee**, **0% GST govt RTO fee shown separately**), Cash/Card/UPI receipts, outstanding dues list | Scene 6: Clear bill with GST + Dues |
| `/admin/payroll` | Monthly instructor payroll auto-computed from completed lesson hours × hourly rate, approve & mark paid | Scene 6: Pay instructors for hours taught |
| `/admin/reports` | Owner analytics (Today/Week/Month): income per course, running cost per car, first-try RTO pass rate %, enquiry-to-enrollment conversion rate % + CSV/PDF shareable export | Scene 6: Share numbers when needed |

---

## 3. Backend API Endpoints (`backend/src/modules/admin/admin.routes.js`)

All routes require ``authenticate, requireRoles('ADMIN')``:

- `GET /api/v1/admin/dashboard?period=today|week|month`
- `GET /api/v1/admin/enquiries` | `PATCH /enquiries/{id}`
- `GET /api/v1/admin/learners` | `GET /learners/{id}` | `PATCH /learners/{id}/verify-kyc`
- `GET /api/v1/admin/timetable` | `POST /lessons` | `PATCH /lessons/{id}/reassign`
- `GET /api/v1/admin/vehicles` | `POST /vehicles` | `PATCH /vehicles/{id}` | `POST /vehicles/{id}/logs` | `POST /vehicles/{id}/reassign-breakdown`
- `POST /api/v1/admin/fines/trace` — Trace traffic fine by `vehicle_id` + `incident_time`
- `GET /api/v1/admin/licences` | `PATCH /licences/{id}` | `GET /licences/expiring`
- `GET /api/v1/admin/invoices` | `POST /invoices` | `POST /invoices/{id}/payments` | `GET /dues`
- `GET /api/v1/admin/payroll?month=YYYY-MM` | `POST /payroll/generate` | `PATCH /payroll/{id}/pay`
- `GET /api/v1/admin/reports/summary?period=today|week|month`

**WebSocket Broadcasts to Trigger**: `vehicle.reassigned`, `lesson.rescheduled`, `licence.updated`, `payment.recorded`.

---

## 4. TanStack Query Keys (`frontend/src/features/admin/hooks/`)

- `["admin", "dashboard", period]`
- `["admin", "enquiries", filters]`
- `["admin", "learners", search]`
- `["timetable", dateRange]`
- `["vehicles"]`, `["vehicles", vehicleId, "logs"]`
- `["licences", stage]`
- `["invoices", status]`, `["payroll", month]`, `["reports", period]`

---

## 5. Strict Minimal & Consistent UI Rules (Nandana)

> **Non-Negotiable**: Every Owner/Admin page MUST visually match Sooraj's, Surya's, and Vrindha's portals identically. Follow [`../plan.md`](../plan.md#8-strict-minimal--consistent-ui-standard-mandatory-across-all-4-portals).

- **Locked Visual Tokens**: `bg-slate-50` page canvas, `bg-white border border-slate-200 rounded-lg shadow-sm` cards, `text-slate-900` headings, `text-slate-500` subtitles, `bg-blue-600` primary CTA. **Zero gradients, zero custom CSS files, zero extra UI libraries — shadcn/ui + Lucide (`h-4 w-4`) only.**
- **Standard Page Anatomy**:
  1. **Header**: `text-2xl font-semibold tracking-tight` title + 1-line subtitle on left; max **1 primary blue button** on right (e.g., `+ Add Vehicle`, `Generate Payroll`).
  2. **KPI Strip** (Dashboard / Reports / Payments): Max 4 cards in `grid gap-4 sm:grid-cols-2 lg:grid-cols-4` using `tabular-nums` and `formatINR()`.
  3. **Filter Bar**: Single compact row (1 search input + max 2–3 dropdowns like Period / Status).
  4. **Data Surface**: Clean shadcn `Table` (`overflow-x-auto`, max 6–7 columns, right-aligned `₹` columns, secondary info in a clean `Dialog`) or shared `<TimetableCalendar />`.
- **Locked Status Badges**:
  - `emerald`: `AVAILABLE`, `PAID`, `DL_PASSED`, `CONVERTED`
  - `amber`: `MAINTENANCE`, `PARTIAL`, `EXPIRING_SOON`, `FOLLOW_UP`
  - `red`: `BREAKDOWN`, `OVERDUE`, `DL_FAILED`
  - `slate`: `SCHEDULED`, `NEW`, `DRAFT`
- **Mandatory 3 States**: Every data screen MUST handle **Loading** (shadcn `Skeleton`), **Empty** (1-line message + CTA), and **Error** (inline red alert + Retry button).

---

## 6. Mandatory Git & Regular Commit Rules (Nandana)

> **Team Commitment**: Nandana, Sooraj, Surya, and Vrindha MUST all commit regularly so progress is transparent, rollbacks are easy, and GitHub reflects steady daily contributions.

### Your Branch Pattern
```bash
git checkout dev
git pull origin dev
git checkout -b feat/nandana-<short-topic>
# Examples:
# feat/nandana-owner-dashboard
# feat/nandana-fleet-breakdown-reassign
# feat/nandana-traffic-fine-trace
# feat/nandana-gst-billing-payroll
```

### Commit Frequency Checklist
- [ ] **Commit every 45–90 minutes** or right after each discrete unit (1 API endpoint, 1 service function, 1 TanStack hook, 1 table/dialog, or 1 bug fix).
- [ ] **Minimum 2–3 clean commits per work session** — NEVER hold changes for days in one giant commit.
- [ ] **Push daily** at the end of every work session: `git push -u origin feat/nandana-<topic>`.
- [ ] **Open small Pull Requests into `dev` every 1–2 days** and rebase on `origin/dev` before starting each session.

### Good Commit Message Examples
```bash
git commit -m "feat(admin): add owner dashboard KPI aggregation service"
git commit -m "feat(admin): implement traffic fine driver lookup by vehicle and timestamp"
git commit -m "feat(admin): wire 1-click breakdown reassignment with WebSocket broadcast"
git commit -m "feat(admin): build GST split invoice table and instructor payroll page"
git commit -m "fix(admin): prevent overlapping vehicle assignment during breakdown reassignment"
```

---

## 7. Milestone Delivery Checklist

- [ ] **Milestone 1**: Owner dashboard (Today/Week/Month KPIs), Learners directory & KYC verification
- [ ] **Milestone 2**: Master React Big Calendar timetable & Enquiries funnel overview
- [ ] **Milestone 3**: Fleet registry, Fuel/Service logs, Breakdown leaderboard, 1-click reassignment, Traffic fine driver trace
- [ ] **Milestone 4**: RTO Licence pipeline overview & expiry alerts, GST-split billing & dues tracker
- [ ] **Milestone 5**: Instructor payroll generator & Owner analytics with CSV/PDF export

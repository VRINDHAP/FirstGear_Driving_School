# Vrindha's Handbook — Staff / Tutor Desk (`staff`) & Parent Portal (`parent`)

> **Developer**: **Vrindha**
> **Roles Owned**:
> 1. **Office Staff / Tutor Coordinator Desk** (`/staff/*`, `/api/v1/staff/*`, RBAC: `STAFF`)
> 2. **Parent / Guardian Portal** (`/parent/*`, `/api/v1/parent/*`, RBAC: `PARENT`)
> **Read First**: [`../plan.md`](../plan.md)

---

## 1. Your Owned Files (Strict Boundary — Zero Merge Conflicts)

| Layer | Owned Paths (Vrindha Only) |
| :--- | :--- |
| **Staff / Tutor Desk Frontend** | `frontend/src/app/staff/**` & `frontend/src/features/staff/**` |
| **Staff / Tutor Desk Backend** | `backend/src/modules/staff/**` (`staff.routes.js`, `staff.controller.js`, `staff.service.js`) |
| **Parent Portal Frontend** | `frontend/src/app/parent/**` & `frontend/src/features/parent/**` |
| **Parent Portal Backend** | `backend/src/modules/parent/**` (`parent.routes.js`, `parent.controller.js`, `parent.service.js`) |
| **Do NOT Touch Without PR** | `admin/` (Nandana), `learner/` (Sooraj), `instructor/` (Surya), `database/schema.sql`, `frontend/src/components/ui/`. |

---

## 2. Part A — Staff / Tutor Desk Pages (`/staff/*`)

Handles front-office operations: enquiries, trial-to-admission onboarding, parent linking, RTO licence paperwork, and walk-in fee collection.

| Route | Key Capabilities | FirstGear Business Rule |
| :--- | :--- | :--- |
| `/staff/dashboard` | Live counts of pending enquiries, pending KYC docs, expiring LL alerts, and unpaid invoices | Scene 1 & Scene 4 |
| `/staff/enquiries` | Capture Calls, Walk-ins, and WhatsApp leads (vehicle type, existing LL, pickup address, female instructor preference, parent details), schedule trial lessons, track follow-up dates | Scene 1: "A nervous beginner calls" |
| `/staff/admissions` | **1-click Convert Enquiry/Trial → Enrollment** without re-typing details, upload learner KYC docs (ID, address proof, photo) once to Supabase Storage, link Parent account (`parent_user_id`), generate initial GST invoice | Scene 1: No duplicate data entry |
| `/staff/learners` | Fast learner search & complete office history timeline (course, KYC status, remaining quota, payment dues, RTO stage) | Scene 1: Any staff finds a learner instantly |
| `/staff/timetable` | Office view of **React Big Calendar** to help walk-in/phone callers find open slots and coordinate tutors/instructors | Scene 2: "The 7 AM rush" |
| `/staff/licence-tracking` | Advance RTO pipeline stages (`DOCUMENTS_COLLECTED` → `LL_APPLIED` → `LL_ISSUED` → `DL_TEST_BOOKED` → `DL_PASSED`/`DL_FAILED`), view quiz readiness from Sooraj's mock tests, flag 30-day wait & 6-month expiry dates | Scene 4: "From learner's licence to test day" |
| `/staff/payments` | Record walk-in Cash / Card / UPI installment payments (e.g., 50% joining + balance before test), issue GST receipts | Scene 6: Installments & receipts |

---

## 3. Part B — Parent / Guardian Portal Pages (`/parent/*`)

> **Strict Security Rule**: Every Parent endpoint MUST call ``verifyParentOwnsLearner(req.user.id, learnerId)`` so a parent can ONLY ever view their own linked child(ren)!

| Route | Key Capabilities | FirstGear Business Rule |
| :--- | :--- | :--- |
| `/parent/dashboard` | Child selector (if >1 child enrolled), course progress (`12 / 20 lessons`), next lesson details (time, instructor, vehicle), attendance %, latest skill average, licence countdown, fee balance due | Scene 1 ("Father enrolls 18-year-old son") & Scene 3 |
| `/parent/learner-profile` | Read-only view of enrolled course, pickup address, KYC verification badge, signed digital enrollment confirmation | Scene 1: Guardian transparency |
| `/parent/schedule` | Read-only **React Big Calendar** showing child's upcoming & past lessons + instant WebSocket banner if a car breakdown causes reassignment | Scene 2 & Scene 5 |
| `/parent/attendance` | Attendance log (`COMPLETED`, `SCHEDULED`, `CANCELLED`, `LATE_CANCELLED`, `NO_SHOW`) highlighting any `<3h` late cancellations that deducted course quota | Scene 2: 3-hour cancellation accountability |
| `/parent/progress` | Visual skill bars (Steering, Clutch Control, Gear Shifting, Reverse Parking, Hill Start, Traffic Rules) + instructor remarks from Surya + child's Road-Sign Quiz readiness from Sooraj | Scene 3: "Parent paying for the course sees progress at a glance" |
| `/parent/licence` | Visual RTO milestone stepper (`Documents` → `LL Issued` → `30-Day Wait` → `DL Eligible` → `Test Day` + test car) + 6-month LL expiry warning | Scene 4: No licence expires unnoticed |
| `/parent/payments` | Transparent billing ledger with **GST split** (school fee + 18% GST vs separate 0% GST govt RTO fee), printable receipt, pay balance due action | Scene 6: Clear bill with GST & dues |

---

## 4. Backend API Endpoints & TanStack Query Keys

### Staff / Tutor Desk (`backend/src/modules/staff/staff.routes.js` — `STAFF` | `ADMIN`)
- `GET /api/v1/staff/dashboard`
- `GET /api/v1/staff/enquiries` | `POST /enquiries` | `PATCH /enquiries/{id}`
- `POST /api/v1/staff/admissions/convert/{enquiry_id}` — Convert enquiry → learner + optional parent link + enrollment + invoice
- `POST /api/v1/staff/learners/{id}/documents` — Upload KYC docs to Supabase Storage
- `GET /api/v1/staff/learners?q=...` | `GET /staff/timetable`
- `GET /api/v1/staff/licences` | `PATCH /licences/{id}/stage` (broadcasts `licence.updated`)
- `POST /api/v1/staff/payments` (broadcasts `payment.recorded`)

### Parent Portal (`backend/src/modules/parent/parent.routes.js` — `PARENT`)
- `GET /api/v1/parent/children`
- `GET /api/v1/parent/dashboard?learner_id={id}`
- `GET /api/v1/parent/learners/{learner_id}/profile`
- `GET /api/v1/parent/learners/{learner_id}/schedule`
- `GET /api/v1/parent/learners/{learner_id}/attendance`
- `GET /api/v1/parent/learners/{learner_id}/progress`
- `GET /api/v1/parent/learners/{learner_id}/licence`
- `GET /api/v1/parent/learners/{learner_id}/payments` | `POST /invoices/{invoice_id}/pay`

### TanStack Query Keys
- Staff: `["staff", "dashboard"]`, `["staff", "enquiries", filters]`, `["staff", "learners", search]`, `["licences", "staff"]`
- Parent: `["parent", "children"]`, `["parent", "dashboard", learnerId]`, `["lessons", "parent", learnerId]`, `["attendance", "parent", learnerId]`, `["progress", "parent", learnerId]`, `["licences", "parent", learnerId]`, `["invoices", "parent", learnerId]`

---

## 5. Strict Minimal & Consistent UI Rules (Vrindha)

> **Non-Negotiable**: Both your Staff Desk and Parent Portal pages MUST visually match Nandana's, Sooraj's, and Surya's portals identically. Follow [`../plan.md`](../plan.md#8-strict-minimal--consistent-ui-standard-mandatory-across-all-4-portals).

- **Locked Visual Tokens**: `bg-slate-50` page canvas, `bg-white border border-slate-200 rounded-lg shadow-sm` cards, `text-slate-900` headings, `text-slate-500` helper text, `bg-blue-600` primary CTA. **Zero gradients, zero custom CSS files, zero extra UI libraries — shadcn/ui + Lucide (`h-4 w-4`) only.**
- **Standard Page Anatomy**:
  1. **Header**: `text-2xl font-semibold tracking-tight` title + 1-line subtitle on left; max **1 primary blue button** on right (e.g., `+ New Enquiry`, `Pay Balance Due`) or compact child selector dropdown in Parent Portal.
  2. **KPI Strip** (Dashboards): Max 3–4 clean cards using `tabular-nums` and `formatINR()`.
  3. **Filter Bar** (Staff lists): 1 search input + max 2–3 compact filter dropdowns.
  4. **Main Surface**: Clean `overflow-x-auto` shadcn `Table`, shared `<TimetableCalendar />`, `max-w-xl` admission/enquiry forms, simple horizontal skill bars (Parent Progress), or printable GST receipt card (Parent Payments).
- **Locked Status Badges**:
  - `emerald`: `COMPLETED`, `PAID`, `DL_PASSED`, `CONVERTED`, `QUIZ_READY`
  - `amber`: `FOLLOW_UP`, `PARTIAL`, `LATE_CANCELLED`, `EXPIRING_SOON`
  - `red`: `NO_SHOW`, `OVERDUE`, `BREAKDOWN_REASSIGNED`
  - `slate`: `SCHEDULED`, `NEW`, `PENDING`
- **Clear GST Billing Presentation**: Right-align School Fee, CGST (9%), SGST (9%), and Government RTO Fee (0% GST) using `tabular-nums`.
- **Mandatory 3 States**: Every page in both portals MUST render **Loading** (shadcn `Skeleton`), **Empty** (1-line message), and **Error** (inline red alert + Retry button).

---

## 6. Mandatory Git & Regular Commit Rules (Vrindha)

> **Team Commitment**: Nandana, Sooraj, Surya, and Vrindha MUST all commit regularly so progress is transparent, rollbacks are easy, and GitHub reflects steady daily contributions.

### Your Branch Pattern
```bash
git checkout dev
git pull origin dev
git checkout -b feat/vrindha-<short-topic>
# Examples:
# feat/vrindha-staff-enquiry-admissions
# feat/vrindha-staff-licence-tracking
# feat/vrindha-parent-dashboard-schedule
# feat/vrindha-parent-progress-gst-bills
```

### Commit Frequency Checklist
- [ ] **Commit every 45–90 minutes** or right after each discrete piece (1 endpoint, 1 ownership guard, 1 TanStack hook, 1 page component).
- [ ] **Minimum 2–3 clean commits per work session** — never hold days of work in one giant commit.
- [ ] **Push daily** at the end of every work session: `git push -u origin feat/vrindha-<topic>`.
- [ ] **Open small Pull Requests into `dev` every 1–2 days** (keep `staff` PRs and `parent` PRs small and focused) and rebase on `origin/dev` before starting each session.

### Good Commit Message Examples
```bash
git commit -m "feat(staff): implement enquiry intake and 1-click admission conversion"
git commit -m "feat(staff): add RTO licence stage updater with 30-day and 6-month checks"
git commit -m "feat(parent): enforce strict parent-to-child ownership guard on all routes"
git commit -m "feat(parent): build read-only calendar schedule and attendance table"
git commit -m "feat(parent): render skill progress bars and GST-split invoice receipt"
```

---

## 7. Milestone Delivery Checklist

- [ ] **Milestone 1 (Staff)**: Staff dashboard, Enquiries intake (Call/Walk-in/WhatsApp) & 1-click Admissions conversion with parent linking
- [ ] **Milestone 2 (Staff)**: Supabase KYC uploads, Learner quick lookup, RTO licence stage tracking & Walk-in fee recording
- [ ] **Milestone 3 (Parent)**: Parent ownership security guard, Multi-child selector, Parent Dashboard & Child Profile
- [ ] **Milestone 4 (Parent)**: Read-only React Big Calendar schedule, Attendance log (highlighting 3h late cancellations) & Skill Progress + Quiz scores
- [ ] **Milestone 5 (Parent)**: RTO Licence countdown stepper, GST-split Billing ledger & Balance Due payment flow

# Member 4 Handbook — Parent / Guardian Portal (`parent`)

> **Role**: Parent / Guardian paying for & monitoring their child's driving training
> **Portal URL**: `/parent/*` | **API Prefix**: `/api/v1/parent/*` | **RBAC Role**: `PARENT`
> **Read First**: [`../plan.md`](../plan.md)

---

## 1. Your Owned Files (Strict Boundary — Zero Merge Conflicts)

You own the full vertical slice for **Parent**:

| Layer | Owned Paths |
| :--- | :--- |
| **Next.js Pages** | `frontend/src/app/parent/**` |
| **Frontend Feature Code** | `frontend/src/features/parent/**` (`components/`, `hooks/`, `api.ts`, `types.ts`) |
| **FastAPI Backend Module** | `backend/modules/parent/**` (`router.py`, `service.py`, `schemas.py`) |
| **Shared Coordination** | Do NOT edit `admin/`, `staff/`, or `learner/` folders. Coordinate in team chat before touching `backend/shared/models.py` or `frontend/src/components/ui/`. |

---

## 2. Pages & Features to Build (Mapped to FirstGear Scenes)

> **Security Rule**: Every Parent endpoint MUST verify `learner.parent_id == current_user.id`! Support parents who may have more than one child enrolled (child selector dropdown if `children.length > 1`).

| Route | Key Capabilities | FirstGear Business Rule |
| :--- | :--- | :--- |
| `/parent/dashboard` | At-a-glance overview for linked child: course progress (`12 / 20 lessons`), next lesson details (time, instructor name, vehicle reg no.), attendance rate, latest skill score, licence countdown, fee balance due | Scene 1 ("Father enrolls 18-year-old son") & Scene 3 ("Parent paying for the course sees progress at a glance") |
| `/parent/learner-profile` | Read-only view of child's enrolled course, home pickup location, preferred instructor settings, KYC verification status badge, signed digital enrollment confirmation | Scene 1: Transparency for guardian |
| `/parent/schedule` | Read-only **React Big Calendar** of child's upcoming & past driving lessons (shows instructor, car/scooter number, pickup flag, and instant WebSocket banner if a car breakdown triggers reassignment) | Scene 2 & Scene 5 |
| `/parent/attendance` | Lesson attendance log (`COMPLETED`, `SCHEDULED`, `CANCELLED`, `LATE_CANCELLED`, `NO_SHOW`) with attendance percentage and alert if late cancellations consumed course quota | Scene 2: 3-hour cancellation accountability |
| `/parent/progress` | Visual skill radar/bars (Steering, Clutch Control, Gear Shifting, Reverse Parking, Hill Start, Traffic Rules) + instructor remarks after each lesson + child's Road-Sign Quiz scores & RTO readiness badge | Scene 3: "Any instructor & parent should see learner progress at a glance" |
| `/parent/licence` | Visual RTO milestone tracker (`Documents Collected` → `LL Issued` → `30-Day Wait Countdown` → `DL Eligible` → `Test Date` + test car), 6-month LL expiry warning | Scene 4: No licence expires unnoticed |
| `/parent/payments` | Complete billing ledger with **GST breakdown** (school fee + 18% GST vs separate 0% GST govt RTO fee), installment history (50% joining + remaining before test), downloadable GST receipt, pay balance due action | Scene 6: Clear bill with GST & dues |

---

## 3. Backend API Endpoints (`backend/modules/parent/router.py`)

All routes require `Depends(require_roles(UserRole.PARENT))` and MUST enforce ownership (`learner.parent_id == current_user.id`):

- `GET /api/v1/parent/children` — List all learners linked to this parent account
- `GET /api/v1/parent/dashboard?learner_id={id}` — Unified KPI summary (quota, attendance %, next lesson, avg skill rating, licence status, balance due)
- `GET /api/v1/parent/learners/{learner_id}/profile` — Course details, pickup details, KYC status, enrollment signature status
- `GET /api/v1/parent/learners/{learner_id}/schedule` — Calendar events (past + upcoming lessons with instructor & vehicle info)
- `GET /api/v1/parent/learners/{learner_id}/attendance` — Detailed attendance table + late-cancellation summary
- `GET /api/v1/parent/learners/{learner_id}/progress` — Skill averages, per-lesson instructor notes, quiz attempt scores & readiness indicator
- `GET /api/v1/parent/learners/{learner_id}/licence` — RTO pipeline stage, `ll_issue_date`, `dl_eligible_date`, `ll_expiry_date`, countdown days, test vehicle
- `GET /api/v1/parent/learners/{learner_id}/payments` — Invoices with GST/govt-fee split, payment history, outstanding dues
- `POST /api/v1/parent/invoices/{invoice_id}/pay` — Record parent online/UPI payment for child's balance due (broadcasts `payment.recorded`)

---

## 4. TanStack Query Keys (`frontend/src/features/parent/hooks/`)

- `["parent", "children"]`
- `["parent", "dashboard", learnerId]`
- `["parent", "profile", learnerId]`
- `["lessons", "parent", learnerId]`
- `["attendance", "parent", learnerId]`
- `["progress", "parent", learnerId]`
- `["licences", "parent", learnerId]`
- `["invoices", "parent", learnerId]`

---

## 5. Strict Minimal & Consistent UI Rules (Member 4)

> **Non-Negotiable**: Your Parent pages MUST visually match Admin, Staff, and Learner portals identically. Follow the locked tokens in [`../plan.md`](../plan.md#8-strict-minimal--consistent-ui-standard-mandatory-across-all-4-portals).

- **Minimal, Transparent & Trustworthy**: Parents want immediate clarity on safety, attendance, skill progress, and payments — never clutter screens with dense jargon or unnecessary controls. Use `bg-slate-50` canvas, `bg-white border border-slate-200 rounded-lg` cards, `text-slate-900` headings, and `text-slate-500` labels. **No gradients, no custom CSS files, no extra UI libraries.**
- **Standard Page Anatomy**:
  1. **Header**: `text-2xl font-semibold tracking-tight` title + 1-line subtitle on left; compact child selector dropdown (if >1 child linked) or at most **1 primary CTA** (e.g., `Pay Balance Due` on `/parent/payments`) on right.
  2. **KPI Strip** (Dashboard): Max 3–4 clean cards (`Lessons Completed`, `Attendance Rate`, `Licence Countdown`, `Fee Balance Due`) using `tabular-nums` and `formatINR()`.
  3. **Main Surface**: Read-only `<TimetableCalendar />`, clean `overflow-x-auto` shadcn `Table` (Attendance & Payments), simple horizontal skill bars (Progress), or clean milestone stepper (Licence).
- **Locked Status Badges**:
  - `emerald`: `COMPLETED`, `PAID`, `DL_PASSED`, `QUIZ_READY`
  - `amber`: `LATE_CANCELLED`, `PARTIAL`, `EXPIRING_SOON`
  - `red`: `NO_SHOW`, `OVERDUE`, `BREAKDOWN_REASSIGNED`
  - `slate`: `SCHEDULED`, `PENDING`
- **Clear GST Billing Presentation**: Display School Fee, CGST (9%), SGST (9%), and Government RTO Fee (0% GST) as cleanly aligned right-justified rows (`tabular-nums`) inside a printable white invoice card.
- **Required States**: Every data-driven screen must handle **Loading** (shadcn `Skeleton`), **Empty** (clear 1-line message), and **Error** (inline red alert + Retry button).

---

## 6. Mandatory Git & Regular Commit Rules (Member 4)

> **Team Commitment**: All 4 members MUST commit regularly so progress is transparent, rollbacks are safe, and GitHub commit history reflects steady contribution.

### Your Branch Pattern
```bash
git checkout dev
git pull origin dev
git checkout -b feat/parent-<short-topic>
# Examples:
# feat/parent-child-ownership-guard
# feat/parent-dashboard-overview
# feat/parent-progress-and-quiz-view
# feat/parent-gst-receipt-payments
```

### Commit Frequency Checklist
- [ ] **Commit every 45–90 minutes** or after each logical piece of work (1 endpoint, 1 authorization guard, 1 TanStack hook, 1 page component).
- [ ] **Minimum 2–3 clean commits per work session** — NEVER leave uncommitted changes piling up for days.
- [ ] **Push your branch daily** to GitHub: `git push -u origin feat/parent-<topic>`.
- [ ] **Open small Pull Requests into `dev` every 1–2 days** so the integrated app stays continuously testable.
- [ ] **Sync with `dev` before starting each session**: `git fetch origin && git rebase origin/dev`.

### Good Commit Message Examples
```bash
git commit -m "feat(parent): enforce strict parent-to-learner ownership dependency"
git commit -m "feat(parent): implement dashboard summary endpoint and TanStack hook"
git commit -m "feat(parent): build read-only React Big Calendar schedule with live alerts"
git commit -m "feat(parent): add skill progress breakdown and instructor remarks timeline"
git commit -m "feat(parent): render GST vs govt RTO fee split invoice receipt"
```

---

## 7. Milestone Delivery Checklist

- [ ] **Milestone 1**: Parent responsive shell, Multi-child selector, Ownership security check, Parent Dashboard
- [ ] **Milestone 2**: Child Profile & KYC status view, Read-only React Big Calendar schedule with WebSocket updates
- [ ] **Milestone 3**: Attendance log (highlighting 3-hour late cancellations) & Lesson-by-lesson Skill Progress + Quiz scores
- [ ] **Milestone 4**: RTO Licence tracker (30-day eligibility & 6-month expiry countdowns)
- [ ] **Milestone 5**: GST-split Billing ledger, Printable Receipt view & Balance Due payment flow

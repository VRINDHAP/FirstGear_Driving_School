# Member 3 Handbook — Learner Portal (`learner`)

> **Role**: Enrolled & Trial Driving Students
> **Portal URL**: `/learner/*` | **API Prefix**: `/api/v1/learner/*` | **RBAC Role**: `LEARNER`
> **Read First**: [`../plan.md`](../plan.md)

---

## 1. Your Owned Files (Strict Boundary — Zero Merge Conflicts)

You own the full vertical slice for **Learner**:

| Layer | Owned Paths |
| :--- | :--- |
| **Next.js Pages** | `frontend/src/app/learner/**` |
| **Frontend Feature Code** | `frontend/src/features/learner/**` (`components/`, `hooks/`, `api.ts`, `types.ts`) |
| **FastAPI Backend Module** | `backend/modules/learner/**` (`router.py`, `service.py`, `schemas.py`) |
| **Shared Coordination** | Do NOT edit `admin/`, `staff/`, or `parent/` folders. Coordinate in team chat before touching `backend/shared/models.py` or `frontend/src/components/ui/`. |

---

## 2. Pages & Features to Build (Mapped to FirstGear Scenes)

> **Mobile-First Requirement**: College students and office workers book slots, sign enrollment forms, and take road-sign mock quizzes primarily on their smartphones!

| Route | Key Capabilities | FirstGear Business Rule |
| :--- | :--- | :--- |
| `/learner/dashboard` | Course progress bar (e.g., `12 / 20 lessons done`, `8 remaining`), next upcoming lesson card (time, instructor, car number, pickup flag), 24h reminder banner, licence countdown, post-pass review prompt | Scene 2, Scene 3, Scene 4 |
| `/learner/profile` | Personal details, home pickup address, **woman instructor preference toggle**, upload KYC docs once (ID proof, address proof, photo → Supabase Storage), **touch-screen digital enrollment signature pad** | Scene 1: "Collect docs once & sign enrollment on phone" |
| `/learner/booking` | Interactive **React Big Calendar** showing ONLY truly available slots (`06:00–20:00`, respecting 45m car / 30m scooter / 60m refresher, female instructor filter, active vehicles, zero double-booking); book extra lessons (`₹450`) when quota reaches 0 | Scene 2: "The 7 AM rush" |
| `/learner/schedule` | Upcoming & past lessons list, **Reschedule** or **Cancel** button with clear warning if `< 3 hours` before start ("Late cancellation counts as 1 lesson!"), live WebSocket notifications if car is reassigned | Scene 2 & Scene 5 |
| `/learner/progress` | Visual skill breakdown (Steering, Clutch, Gear Shifting, Reverse Parking, Hill Start, Traffic Rules) with trend chart & instructor lesson-by-lesson feedback | Scene 3: "Clutch, brake and the hill start" |
| `/learner/road-sign-quiz` | Timed interactive **Road Signs & Traffic Rules Practice Quiz** (MCQ with instant explanations, score history, "RTO Test Ready" badge when consistently scoring ≥ 80%) | Scene 3: Practice tests on phone |
| `/learner/licence` | Visual RTO milestone stepper (`Documents` → `LL Applied` → `LL Issued` → `30-Day Wait Countdown` → `DL Eligible` → `Test Day` + assigned practice car), 6-month LL expiry warning, review & next-course offer after passing | Scene 4: "From learner's licence to test day" |
| `/learner/payments` | Course fee summary, **GST-split invoice viewer** (school fee + 18% GST vs separate 0% GST govt RTO fee), installment history, balance due alert, UPI/Card payment action | Scene 6: Clear bill with GST |

---

## 3. Backend API Endpoints (`backend/modules/learner/router.py`)

All routes require `Depends(require_roles(UserRole.LEARNER))` and strictly scope queries to `current_user.id`:

- `GET /api/v1/learner/dashboard` — Enrollment quota, next lesson, latest progress, licence status, dues
- `GET /api/v1/learner/profile` | `PATCH /profile`
- `POST /api/v1/learner/profile/documents` — Upload ID/Address/Photo to Supabase Storage
- `POST /api/v1/learner/profile/signature` — Save digital enrollment signature image + timestamp
- `GET /api/v1/learner/slots?date=YYYY-MM-DD&vehicle_type=CAR|SCOOTER&female_only=true|false` — Compute real-time conflict-free slots
- `POST /api/v1/learner/lessons/book` — Book slot (enforces zero overlap + quota/extra-lesson check + WebSocket `lesson.booked`)
- `PATCH /api/v1/learner/lessons/{id}/reschedule` — Move lesson (enforces 3h rule + zero overlap + WebSocket `lesson.rescheduled`)
- `POST /api/v1/learner/lessons/{id}/cancel` — Apply 3-hour cancellation rule (`LATE_CANCELLED` vs `CANCELLED` + WebSocket `lesson.cancelled`)
- `GET /api/v1/learner/lessons` — Upcoming & historical schedule
- `GET /api/v1/learner/progress` — Aggregated skill scores + lesson-by-lesson remarks
- `GET /api/v1/learner/quiz/questions` | `POST /quiz/submit` | `GET /quiz/attempts`
- `GET /api/v1/learner/licence` | `POST /licence/review` (post-pass review)
- `GET /api/v1/learner/payments` | `GET /invoices/{id}`

---

## 4. TanStack Query Keys (`frontend/src/features/learner/hooks/`)

- `["learner", "dashboard"]`
- `["learner", "profile"]`
- `["slots", date, vehicleType, femaleOnly]`
- `["lessons", "learner"]`
- `["progress", "learner"]`
- `["quiz", "attempts"]`
- `["licences", "learner"]`
- `["invoices", "learner"]`

---

## 5. Strict Minimal & Consistent UI Rules (Member 3)

> **Non-Negotiable**: Your Learner pages MUST visually match Admin, Staff, and Parent portals identically. Follow the locked tokens in [`../plan.md`](../plan.md#8-strict-minimal--consistent-ui-standard-mandatory-across-all-4-portals).

- **Minimal, Calm & Mobile-First**: Beginners are often nervous — keep every screen clean, predictable, and easy to scan on a smartphone. Stick strictly to `bg-slate-50` canvas, `bg-white border border-slate-200 rounded-lg` cards, `text-slate-900` text, and `bg-blue-600` primary buttons. **No gradients, no flashy animations, no custom CSS files, no external UI kits.**
- **Standard Page Anatomy**:
  1. **Header**: `text-2xl font-semibold tracking-tight` title + 1-line subtitle; max **1 primary blue button** (e.g., `Book Lesson`, `Start Practice Quiz`).
  2. **KPI Strip** (Dashboard): Max 3–4 clear cards (`Lessons Remaining`, `Next Lesson`, `Licence Stage`, `Balance Due`) using `tabular-nums` and `formatINR()`.
  3. **Main Surface**: Shared `<TimetableCalendar />`, clean `max-w-xl` forms (Profile/KYC/Signature), clean horizontal milestone stepper (Licence), or crisp card-based MCQ view (Road Sign Quiz).
- **Locked Status Badges**:
  - `emerald`: `COMPLETED`, `PASSED`, `PAID`, `TEST_READY`, `KYC_VERIFIED`
  - `amber`: `LATE_CANCELLED`, `EXPIRING_SOON`, `PARTIAL`, `EXTRA_LESSON`
  - `red`: `OVERDUE`, `FAILED`, `CANCELLED_WARNING`
  - `slate`: `SCHEDULED`, `PENDING`, `IN_PROGRESS`
- **Clear Guardrails on Critical Flows**:
  - Show a concise `amber` inline banner before cancelling a lesson within 3 hours (`"Cancelling under 3 hours still counts as 1 lesson"`).
  - Keep the Road-Sign Quiz focused: 1 question per card, clear `A / B / C / D` buttons (`min-h-11`), instant feedback banner after submission.
- **Required States**: Every page must render **Loading** (shadcn `Skeleton`), **Empty** (1-line message + primary CTA), and **Error** (inline red alert + Retry).

---

## 6. Mandatory Git & Regular Commit Rules (Member 3)

> **Team Commitment**: All 4 members MUST commit regularly so progress is transparent, rollbacks are safe, and GitHub commit history reflects steady contribution.

### Your Branch Pattern
```bash
git checkout dev
git pull origin dev
git checkout -b feat/learner-<short-topic>
# Examples:
# feat/learner-digital-signature-kyc
# feat/learner-calendar-self-booking
# feat/learner-3hr-cancellation-rule
# feat/learner-road-sign-quiz
```

### Commit Frequency Checklist
- [ ] **Commit every 45–90 minutes** or right after completing each sub-task (1 endpoint, 1 slot-validation helper, 1 UI page, 1 quiz component).
- [ ] **Minimum 2–3 clean commits per work session** — avoid massive end-of-day/end-of-week commits.
- [ ] **Push your branch at the end of every session**: `git push -u origin feat/learner-<topic>`.
- [ ] **Open small Pull Requests into `dev` every 1–2 days** so Admin/Staff/Parent portals can test against live learner bookings.
- [ ] **Pull latest `dev` every morning** before coding: `git fetch origin && git rebase origin/dev`.

### Good Commit Message Examples
```bash
git commit -m "feat(learner): implement conflict-free slot availability calculator"
git commit -m "feat(learner): enforce 3-hour late cancellation lesson deduction"
git commit -m "feat(learner): add mobile signature canvas and Supabase Storage upload"
git commit -m "feat(learner): build timed road-sign practice quiz with readiness badge"
git commit -m "fix(learner): handle extra-lesson billing when course quota reaches zero"
```

---

## 7. Milestone Delivery Checklist

- [ ] **Milestone 1**: Learner responsive shell, Dashboard with quota countdown, Profile + KYC upload + Digital signature pad
- [ ] **Milestone 2**: Slot availability engine + React Big Calendar self-booking (with female instructor & pickup filters)
- [ ] **Milestone 3**: Schedule view, Reschedule & 3-hour cancellation enforcement + live WebSocket updates
- [ ] **Milestone 4**: Skill progress tracker + Interactive Road-Sign & Traffic Rules Mock Quiz
- [ ] **Milestone 5**: RTO Licence milestone stepper (30-day & 6-month rules), Post-pass review prompt & GST Invoice viewer

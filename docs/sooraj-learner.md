# Sooraj's Handbook — Learner Portal (`learner`)

> **Developer**: **Sooraj**
> **Role Owned**: Enrolled & Trial Driving Students
> **Portal URL**: `/learner/*` | **API Prefix**: `/api/v1/learner/*` | **RBAC Role**: `LEARNER`
> **Read First**: [`../plan.md`](../plan.md)

---

## 1. Your Owned Files (Strict Boundary — Zero Merge Conflicts)

| Layer | Owned Paths (Sooraj Only) |
| :--- | :--- |
| **Next.js Pages** | `frontend/src/app/learner/**` |
| **Frontend Feature Code** | `frontend/src/features/learner/**` (`components/`, `hooks/`, `api.ts`, `types.ts`) |
| **Express Backend Module** | `backend/src/modules/learner/**` (`learner.routes.js`, `learner.controller.js`, `learner.service.js`) |
| **Do NOT Touch Without PR** | `admin/` (Nandana), `instructor/` (Surya), `staff/` & `parent/` (Vrindha), `database/schema.sql`, `frontend/src/components/ui/`. |

---

## 2. Pages & Features to Build (Mapped to FirstGear Scenes)

| Route | Key Capabilities | FirstGear Business Rule |
| :--- | :--- | :--- |
| `/learner/dashboard` | Course progress bar (`12 / 20 lessons done`, `8 remaining`), next upcoming lesson card (time, instructor, vehicle, pick-up), 24h reminder banner, licence countdown, post-pass review prompt | Scene 2, Scene 3, Scene 4 |
| `/learner/profile` | Personal details, home pickup address, **woman instructor preference toggle**, upload KYC docs once (ID proof, address proof, photo → Supabase Storage), **mobile touch-screen digital enrollment signature pad** | Scene 1: Collect docs once & sign on phone |
| `/learner/booking` | Interactive **React Big Calendar** showing ONLY real-time conflict-free slots (`06:00–20:00`, 45m car / 30m scooter / 60m refresher, female instructor filter, active vehicles only); book extra lessons (`₹450`) when quota hits 0 | Scene 2: "The 7 AM rush" |
| `/learner/schedule` | Upcoming & past lessons list, **Reschedule** or **Cancel** action with clear warning if `< 3 hours` before start ("Late cancellation counts as 1 lesson!"), live WebSocket toast if car is reassigned due to breakdown | Scene 2 & Scene 5 |
| `/learner/progress` | Visual skill ratings (Steering, Clutch Control, Gear Shifting, Reverse Parking, Hill Start, Traffic Rules) + lesson-by-lesson instructor remarks from Surya's logs | Scene 3: "Clutch, brake and the hill start" |
| `/learner/road-sign-quiz` | Timed interactive **Road Signs & Traffic Rules Practice Quiz** (MCQ with instant explanations, attempt history, "RTO Test Ready" badge when consistently scoring ≥ 80%) | Scene 3: Practice tests on phone |
| `/learner/licence` | Visual RTO milestone stepper (`Documents` → `LL Applied` → `LL Issued` → `30-Day Wait Countdown` → `DL Eligible` → `Test Day` + practice car), 6-month LL expiry warning, post-pass review & next-course offer | Scene 4: "From learner's licence to test day" |
| `/learner/payments` | Course fee ledger, **GST-split invoice viewer** (school fee + 18% GST separately from 0% GST govt RTO fee), installment history, balance due alert, UPI/Card payment action | Scene 6: Clear bill with GST |

---

## 3. Backend API Endpoints (`backend/src/modules/learner/learner.routes.js`)

All routes require ``authenticate, requireRoles('LEARNER')`` and strictly scope queries to `current_user.id`:

- `GET /api/v1/learner/dashboard`
- `GET /api/v1/learner/profile` | `PATCH /profile`
- `POST /api/v1/learner/profile/documents` — Upload ID/Address/Photo to Supabase Storage
- `POST /api/v1/learner/profile/signature` — Save digital enrollment signature + timestamp
- `GET /api/v1/learner/slots?date=YYYY-MM-DD&vehicle_type=CAR|SCOOTER&female_only=true|false`
- `POST /api/v1/learner/lessons/book` — Zero-overlap booking + quota/extra-lesson check + WebSocket `lesson.booked`
- `PATCH /api/v1/learner/lessons/{id}/reschedule` — Move lesson + WebSocket `lesson.rescheduled`
- `POST /api/v1/learner/lessons/{id}/cancel` — Apply 3-hour cancellation rule (`LATE_CANCELLED` vs `CANCELLED` + WebSocket `lesson.cancelled`)
- `GET /api/v1/learner/lessons`
- `GET /api/v1/learner/progress`
- `GET /api/v1/learner/quiz/questions` | `POST /quiz/submit` | `GET /quiz/attempts`
- `GET /api/v1/learner/licence` | `POST /licence/review`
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

## 5. Strict Minimal & Consistent UI Rules (Sooraj)

> **Non-Negotiable**: Every Learner page MUST visually match Nandana's, Surya's, and Vrindha's portals identically. Follow [`../plan.md`](../plan.md#8-strict-minimal--consistent-ui-standard-mandatory-across-all-4-portals).

- **Minimal, Calm & Mobile-First**: Beginners are often nervous — keep every screen clean, scannable, and distraction-free on phones. Stick strictly to `bg-slate-50` canvas, `bg-white border border-slate-200 rounded-lg shadow-sm` cards, `text-slate-900` headings, `text-slate-500` helper text, and `bg-blue-600` primary CTA. **Zero gradients, zero custom CSS files, zero extra UI libraries — shadcn/ui + Lucide (`h-4 w-4`) only.**
- **Standard Page Anatomy**:
  1. **Header**: `text-2xl font-semibold tracking-tight` title + 1-line subtitle; max **1 primary blue button** (e.g., `Book Lesson`, `Start Practice Quiz`).
  2. **KPI Strip** (Dashboard): Max 3–4 clear cards (`Lessons Remaining`, `Next Lesson`, `Licence Stage`, `Balance Due`) with `tabular-nums` and `formatINR()`.
  3. **Main Surface**: Shared `<TimetableCalendar />`, single-column `max-w-xl` forms (Profile/KYC/Signature), clean milestone stepper (Licence), or 1-question-per-card MCQ view (Road Sign Quiz with `min-h-11` buttons).
- **Locked Status Badges**:
  - `emerald`: `COMPLETED`, `PASSED`, `PAID`, `TEST_READY`, `KYC_VERIFIED`
  - `amber`: `LATE_CANCELLED`, `EXPIRING_SOON`, `PARTIAL`, `EXTRA_LESSON`
  - `red`: `OVERDUE`, `FAILED`
  - `slate`: `SCHEDULED`, `PENDING`, `IN_PROGRESS`
- **Clear Guardrails**: Always show a concise `amber` inline banner before cancelling a lesson within 3 hours (`"Cancelling under 3 hours still counts as 1 lesson"`).
- **Mandatory 3 States**: Every page MUST render **Loading** (shadcn `Skeleton`), **Empty** (1-line message + primary CTA), and **Error** (inline red alert + Retry button).

---

## 6. Mandatory Git & Regular Commit Rules (Sooraj)

> **Team Commitment**: Nandana, Sooraj, Surya, and Vrindha MUST all commit regularly so progress is transparent, rollbacks are easy, and GitHub reflects steady daily contributions.

### Your Branch Pattern
```bash
git checkout dev
git pull origin dev
git checkout -b feat/sooraj-<short-topic>
# Examples:
# feat/sooraj-kyc-digital-signature
# feat/sooraj-calendar-self-booking
# feat/sooraj-3hr-cancellation
# feat/sooraj-road-sign-quiz
```

### Commit Frequency Checklist
- [ ] **Commit every 45–90 minutes** or right after each discrete sub-task (1 endpoint, 1 slot helper, 1 UI page, 1 quiz component).
- [ ] **Minimum 2–3 clean commits per work session** — never pile up days of uncommitted code.
- [ ] **Push daily** at the end of every work session: `git push -u origin feat/sooraj-<topic>`.
- [ ] **Open small Pull Requests into `dev` every 1–2 days** and rebase on `origin/dev` before starting each session.

### Good Commit Message Examples
```bash
git commit -m "feat(learner): implement conflict-free slot availability engine"
git commit -m "feat(learner): enforce 3-hour late cancellation lesson deduction"
git commit -m "feat(learner): add mobile signature pad and Supabase Storage KYC upload"
git commit -m "feat(learner): build timed road-sign mock quiz with readiness badge"
git commit -m "fix(learner): charge ₹450 extra lesson fee when course quota reaches zero"
```

---

## 7. Milestone Delivery Checklist

- [ ] **Milestone 1**: Learner dashboard with quota countdown, Profile + Supabase KYC upload + Digital signature pad
- [ ] **Milestone 2**: Conflict-free slot availability API + React Big Calendar self-booking (with female instructor & pickup filters)
- [ ] **Milestone 3**: Schedule view, Reschedule & 3-hour cancellation rule + live WebSocket updates
- [ ] **Milestone 4**: Skill progress view + Interactive Road-Sign & Traffic Rules Mock Quiz
- [ ] **Milestone 5**: RTO Licence milestone stepper (30-day & 6-month rules), Post-pass review & GST invoice viewer

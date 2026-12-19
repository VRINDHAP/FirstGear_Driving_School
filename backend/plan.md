# Backend Architecture Plan — Node.js + Express.js + Supabase

> **Shared Technical Reference** for all 4 developers working inside `backend/`.
> Read [`../plan.md`](../plan.md) for business rules and your personal guide in `docs/`.

---

## 1. Module Ownership

| Path | Owner | Purpose |
| :--- | :--- | :--- |
| `src/server.js`, `src/app.js` | Shared (PR required) | HTTP server, WebSocket mount, Express middlewares & routers |
| `src/config/*` | Shared (PR required) | Env config & Supabase service-role client |
| `src/middleware/*` | Shared (PR required) | JWT auth, RBAC `requireRoles()`, error handler |
| `src/utils/*` | Shared (PR required) | Response envelopes, GST/RTO/3h business rules, WebSocket manager |
| `src/modules/auth/*` | Shared (PR required) | Login, Register, `/me` |
| `src/modules/admin/*` | **Nandana** (Owner / Admin) | Owner dashboard, fleet, fines, payroll, reports |
| `src/modules/learner/*` | **Sooraj** (Learner) | Self-booking, 3h cancellation, KYC, quiz, licence, invoices |
| `src/modules/instructor/*` | **Surya** (Instructor) | Timetable, post-lesson progress notes, leave toggle, breakdowns |
| `src/modules/staff/*` | **Vrindha** (Staff / Tutor Desk) | Enquiries intake, admissions, KYC, RTO tracking, fee collection |
| `src/modules/parent/*` | **Vrindha** (Parent Portal) | Child overview, schedule, attendance, progress, licence, payments |

---

## 2. Running Locally

```bash
cd backend
cp .env.example .env
# Fill in SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and JWT_SECRET_KEY
npm install
npm run dev
```

Health check: `http://localhost:8000/health`

---

## 3. Coding Conventions

1. **Clean 3-File Modules**: Each module uses `<role>.routes.js` (HTTP routes + RBAC), `<role>.controller.js` (parse/validate request + `sendSuccess`), and `<role>.service.js` (Supabase queries + business logic).
2. **RBAC Everywhere**: Every route MUST apply `authenticate` and `requireRoles(...)`. Parent routes MUST additionally call `verifyParentOwnsLearner()`.
3. **Standard Response Envelope**: Always return `{ success: true, message, data }` via `sendSuccess()` from `src/utils/response.js`.
4. **Reuse Business Rules**: Use helpers in `src/utils/businessRules.js` (`calculateGstInvoice`, `isLateCancellation`, `computeLicenceDates`).
5. **WebSocket Broadcasts**: After updating lessons, progress, breakdowns, or payments, call `wsManager.broadcastEvent(...)`.
6. **Regular Git Commits**: Commit after each working endpoint or service unit using `feat(<module>): ...` and push daily!

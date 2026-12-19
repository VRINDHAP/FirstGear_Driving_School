# Backend Architecture Plan — FastAPI + SQLAlchemy + Alembic + Supabase

> **Shared Technical Reference** for all 4 developers working inside `backend/`.
> Read [`../plan.md`](../plan.md) for business rules and your role guide in `docs/`.

---

## 1. Module Ownership

| Path | Owner | Purpose |
| :--- | :--- | :--- |
| `backend/main.py`, `config.py`, `database.py` | Shared (PR required) | App bootstrap, CORS, WebSocket mount, DB engine |
| `backend/core/*` | Shared (PR required) | JWT, RBAC guards, Supabase Storage, WebSocket manager |
| `backend/shared/*` | Shared (PR required) | SQLAlchemy ORM models, common schemas, GST/RTO/3h rules |
| `backend/modules/auth/*` | Shared (PR required) | Login, Register, `/me`, Token refresh |
| `backend/modules/admin/*` | **Nandhana** (Owner / Admin) | Owner dashboard, enquiries overview, fleet, fines, payroll, reports |
| `backend/modules/learner/*` | **Sooraj** (Learner) | Self-booking, 3h cancellation, KYC, quiz, licence, invoices |
| `backend/modules/instructor/*` | **Surya** (Instructor) | Instructor timetable, post-lesson progress notes, leave toggle, breakdowns |
| `backend/modules/staff/*` | **Vrindha** (Staff / Tutor Desk) | Enquiries intake, admissions, KYC onboarding, RTO tracking, fee collection |
| `backend/modules/parent/*` | **Vrindha** (Parent Portal) | Child overview, schedule, attendance, progress, licence, payments |

---

## 2. Running Locally

```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Edit .env with your Supabase DATABASE_URL and keys
alembic upgrade head
uvicorn main:app --reload --port 8000
```

Interactive Swagger docs: `http://localhost:8000/docs`

---

## 3. Coding Conventions

1. **Thin Routers, Fat Services**: Keep `router.py` focused on HTTP status codes, request parsing, and RBAC dependencies. Put all database queries and business logic inside `service.py`.
2. **RBAC Everywhere**: Every endpoint MUST declare `Depends(require_roles(...))`. Parent endpoints MUST additionally verify `learner.parent_user_id == current_user.id`.
3. **Standard Response Wrapper**: Return `ApiResponse(success=True, message="...", data=...)` from `shared/schemas.py`.
4. **Domain Helpers**: Reuse functions in `shared/utils.py` (`calculate_gst_invoice`, `is_late_cancellation`, `compute_licence_dates`, `has_schedule_conflict`) instead of duplicating formulas.
5. **WebSocket Broadcasts**: After committing lesson bookings, cancellations, completions, or breakdowns, call `await ws_manager.broadcast_event(...)`.
6. **Alembic Migrations**: Never alter production tables manually. After updating `shared/models.py`, run:
   ```bash
   alembic revision --autogenerate -m "describe change"
   alembic upgrade head
   ```
7. **Regular Git Commits**: Commit after each working endpoint or service unit using `feat(<module>): ...` and push daily!

# FirstGear Driving School Management System

> **The digital backbone of a busy Pune driving school** — taking learners from their first enquiry call to the day they drive away with a driving licence.

Built as **one unified full-stack platform** with **4 role-based responsive portals** (Admin, Staff/Tutor, Learner, Parent), designed for parallel development by a **team of 4** with clean module boundaries and zero merge conflicts.

---

## Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js (App Router) + React | 4 responsive portals (Admin, Staff/Tutor, Learner, Parent) |
| **Language** | TypeScript | Strict end-to-end type safety |
| **UI Styling** | Tailwind CSS | Responsive, mobile-first modern UI |
| **UI Components** | shadcn/ui | Accessible, reusable component library |
| **API State** | TanStack Query | Caching, invalidation, optimistic updates |
| **Calendar** | React Big Calendar | Interactive timetable, booking & rescheduling |
| **Backend** | FastAPI (Python) | Modular REST APIs & business logic |
| **Database** | Supabase PostgreSQL | Relational data store with constraints |
| **ORM** | SQLAlchemy 2.0 | Typed Python ORM models |
| **Migrations** | Alembic | Versioned schema migrations |
| **File Storage** | Supabase Storage | KYC proofs, photos, signatures, vehicle papers |
| **Authentication** | JWT + RBAC | Secure role-based portal & API access |
| **Real-Time** | FastAPI WebSockets | Live timetable, booking & breakdown alerts |
| **Version Control** | Git + GitHub | Feature branches, PRs, regular commits |
| **Deployment** | Vercel + Supabase Free Tier | Frontend on Vercel, DB/Storage on Supabase |

---

## Team Ownership (4 Developers)

Every team member owns **one complete vertical slice** (Frontend Portal + Feature Module + Backend API Module). Read the Master Plan first, then follow your dedicated guide:

| Member | Portal | Frontend Paths | Backend Path | Member Guide |
| :--- | :--- | :--- | :--- | :--- |
| **Member 1** | **Admin Portal** (Owner / Operations) | `frontend/src/app/admin/`<br>`frontend/src/features/admin/` | `backend/modules/admin/` | [`docs/admin.md`](docs/admin.md) |
| **Member 2** | **Staff / Tutor Portal** (Instructors & Office) | `frontend/src/app/staff/`<br>`frontend/src/features/staff/` | `backend/modules/staff/` | [`docs/staff-tutor.md`](docs/staff-tutor.md) |
| **Member 3** | **Learner Portal** (Students) | `frontend/src/app/learner/`<br>`frontend/src/features/learner/` | `backend/modules/learner/` | [`docs/learner.md`](docs/learner.md) |
| **Member 4** | **Parent Portal** (Parents / Guardians) | `frontend/src/app/parent/`<br>`frontend/src/features/parent/` | `backend/modules/parent/` | [`docs/parent.md`](docs/parent.md) |

### Master Documentation
- **[`plan.md`](plan.md)** — Master architecture, database schema, API contracts, WebSocket events, business rules, and Git workflow.
- **[`frontend/plan.md`](frontend/plan.md)** — Frontend architecture, shadcn/ui, TanStack Query, React Big Calendar & Tailwind conventions.
- **[`backend/plan.md`](backend/plan.md)** — Backend architecture, FastAPI modules, SQLAlchemy, Alembic, JWT RBAC & WebSockets.

---

## Quick Start

### 1. Clone & Configure Environment
```bash
git clone git@github.com:nandgate1302/FirstGear_Driving_School.git
cd FirstGear_Driving_School
cp .env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

### 2. Setup Database (Supabase PostgreSQL)
Run `database/schema.sql` and `database/seed.sql` in the Supabase SQL Editor, or run Alembic migrations:
```bash
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
```

### 3. Run Backend (FastAPI)
```bash
cd backend
uvicorn main:app --reload --port 8000
# API Docs: http://localhost:8000/docs
```

### 4. Run Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
# App: http://localhost:3000
```

---

## Git & Commit Discipline (Mandatory for All 4 Members)

- **Never push directly to `main`.** Work on `dev` or feature branches (`feat/admin-*`, `feat/staff-*`, `feat/learner-*`, `feat/parent-*`).
- **Commit regularly** — make small, atomic commits after every completed component, hook, endpoint, or bug fix (minimum 2–3 meaningful commits per work session).
- Follow **Conventional Commits**: `feat(admin): ...`, `fix(staff): ...`, `feat(learner): ...`, `feat(parent): ...`.
- Only edit files inside your owned directories unless coordinated with the team via a PR.

# FirstGear Driving School

Unified management system for FirstGear Driving School (Pune) with role-based portals for **Owner/Admin**, **Learner**, **Instructor**, **Staff/Tutor Desk**, and **Parent**.

## Tech Stack
- **Frontend:** Next.js, React, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Big Calendar
- **Backend:** Node.js, Express.js (JavaScript ESM), WebSockets (`ws`), JWT + RBAC
- **Database & Storage:** Supabase PostgreSQL (`@supabase/supabase-js`) & Supabase Storage

## Team
| Member | Area | Guide |
| :--- | :--- | :--- |
| Nandana | Owner / Admin | [`docs/nandana-owner.md`](docs/nandana-owner.md) |
| Sooraj | Learner | [`docs/sooraj-learner.md`](docs/sooraj-learner.md) |
| Surya | Instructor | [`docs/surya-instructor.md`](docs/surya-instructor.md) |
| Vrindha | Staff / Tutor & Parent | [`docs/vrindha-staff-parent.md`](docs/vrindha-staff-parent.md) |

See [`plan.md`](plan.md) for architecture, UI standards, API contracts, and Git rules, and [`docs/project-structure.md`](docs/project-structure.md) for the detailed folder-and-file guide.

## Quick Start
```bash
# Backend
cd backend && cp .env.example .env && npm install && npm run dev

# Frontend
cd frontend && cp .env.example .env.local && npm install && npm run dev
```

Commit regularly on feature branches off `dev` (`feat/<name>-<topic>`). Never push directly to `main`.

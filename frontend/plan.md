# Frontend Architecture Plan — Next.js + TypeScript + Tailwind + shadcn/ui

> **Shared Technical Reference** for all 4 developers working inside `frontend/`.
> Read [`../plan.md`](../plan.md) for business rules and your role guide in `docs/`.

---

## 1. Folder Ownership (Zero Merge Conflicts)

| Member | Route Pages | Isolated Feature Directory |
| :--- | :--- | :--- |
| **Nandhana** (Owner / Admin) | `src/app/admin/**` | `src/features/admin/**` |
| **Sooraj** (Learner) | `src/app/learner/**` | `src/features/learner/**` |
| **Surya** (Instructor) | `src/app/instructor/**` | `src/features/instructor/**` |
| **Vrindha** (Staff / Tutor Desk & Parent) | `src/app/staff/**`<br>`src/app/parent/**` | `src/features/staff/**`<br>`src/features/parent/**` |
| **Shared (PR required)** | `src/app/(auth)/**`, `src/components/ui/**`, `src/components/shared/**`, `src/lib/**`, `src/types/**`, `src/middleware.ts` |

---

## 2. Running Locally

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

App runs at `http://localhost:3000`.

---

## 3. Strict Minimal & Consistent UI Rules (Mandatory for All 4 Members)

Every portal must share the exact same minimal, functional, clutter-free visual language:

1. **shadcn/ui + Tailwind Only**: Add reusable primitives via `npx shadcn@latest add <component>` into `src/components/ui/`. Never install another UI library, never create page-specific `.css` files, and avoid inline `style={{}}`.
2. **Locked Visual Tokens**:
   - Canvas: `bg-slate-50` | Surfaces: `bg-white border border-slate-200 rounded-lg shadow-sm`
   - Text: `text-slate-900` (primary), `text-slate-600` (body), `text-slate-500` (muted)
   - Primary CTA: shadcn `<Button>` (`bg-blue-600`), maximum **1 primary button** per header or modal
   - Status Badges: strictly `emerald` (success), `amber` (warning), `red` (danger), `slate` (neutral)
3. **Uniform Page Structure**:
   - **Header**: Title (`text-2xl font-semibold tracking-tight`) + 1-line subtitle (`text-sm text-slate-500`) + primary action on the right
   - **KPI Row** *(optional)*: Max 4 cards (`grid gap-4 sm:grid-cols-2 lg:grid-cols-4`) with `tabular-nums`
   - **Toolbar** *(optional)*: 1 search bar + max 2–3 filter dropdowns
   - **Main Content**: Single clean `<Card>` with `overflow-x-auto` tables or `max-w-xl` forms
4. **Icons & States**: Use `lucide-react` (`h-4 w-4`) consistently. Every data screen MUST handle **Loading** (skeleton), **Empty** (short message + CTA), and **Error** (inline alert + Retry button).
5. **No Visual Clutter**: No gradients, no glassmorphism, no heavy shadows, no flashy animations. Every element must serve a clear user action.
6. **TanStack Query Mandatory**: Put all data fetching hooks (`useQuery`, `useMutation`) inside `src/features/<role>/hooks/`. Never call `fetch` directly inside `useEffect`.
7. **React Big Calendar**: Always reuse `src/components/shared/timetable-calendar.tsx` so styling, IST time formatting, and mobile responsiveness stay consistent across Admin, Staff, Learner, and Parent portals.
8. **Live WebSocket Updates**: `src/lib/websocket.ts` automatically invalidates shared TanStack Query keys (`timetable`, `lessons`, `vehicles`, `licences`, `invoices`) whenever the backend broadcasts an event.
9. **Regular Git Commits**: Make small, atomic commits after every completed page, component, or hook (`feat(<role>): ...`) and push daily!

import Link from "next/link";
import {
  CheckSealSvg,
  NotebookSvg,
  RouteMapSvg,
  SpeedGaugeSvg,
  SteeringWheelSvg,
} from "@/features/instructor/components/card-svgs";

const PORTALS = [
  {
    title: "Owner / Admin",
    owner: "Nandana",
    href: "/admin/dashboard",
    description:
      "Analytics, timetable, fleet & breakdowns, fine tracing, RTO pipeline, GST billing, and payroll.",
    icon: <SpeedGaugeSvg className="h-10 w-10" />,
  },
  {
    title: "Learner",
    owner: "Sooraj",
    href: "/learner/dashboard",
    description:
      "Book and reschedule lessons, upload KYC, road-sign quiz, licence tracker, and GST bills.",
    icon: <RouteMapSvg className="h-10 w-10" />,
  },
  {
    title: "Instructor",
    owner: "Surya",
    href: "/instructor/dashboard",
    description:
      "Today's lessons, skill notes, learner history, breakdown alerts, and monthly earnings.",
    icon: <SteeringWheelSvg className="h-10 w-10" />,
  },
  {
    title: "Staff / Tutor Desk",
    owner: "Vrindha",
    href: "/staff/dashboard",
    description:
      "Enquiries, trial-to-admission KYC onboarding, RTO paperwork, and walk-in fee collection.",
    icon: <NotebookSvg className="h-10 w-10" />,
  },
  {
    title: "Parent",
    owner: "Vrindha",
    href: "/parent/dashboard",
    description:
      "Child's schedule, attendance, skill ratings, licence countdowns, and GST receipts.",
    icon: <CheckSealSvg className="h-10 w-10" />,
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-6 py-16 md:px-10">
      <div className="mb-12 flex flex-col gap-6 border-b border-zinc-200 pb-10 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2.5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
            FirstGear Driving School · Pune
          </p>
          <h1 className="text-4xl font-bold tracking-tight text-zinc-950 sm:text-5xl">
            Driving School, simplified.
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-zinc-600">
            12 dual-control cars, 6 scooters, and 10 instructors — one minimal platform from first
            enquiry to driving licence.
          </p>
        </div>

        <Link
          href="/login"
          prefetch={true}
          className="fg-press inline-flex h-11 shrink-0 items-center justify-center rounded-lg bg-zinc-950 px-6 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Sign in
        </Link>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {PORTALS.map((portal) => (
          <Link
            key={portal.href}
            href={portal.href}
            prefetch={true}
            className="fg-card group flex h-full flex-col justify-between rounded-xl border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <div>
              <div className="mb-5 flex items-start justify-between gap-3">
                <div className="text-zinc-900/20 transition-colors duration-100 group-hover:text-zinc-950">
                  {portal.icon}
                </div>
                <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-700">
                  {portal.owner}
                </span>
              </div>
              <h2 className="text-lg font-bold tracking-tight text-zinc-950">{portal.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-zinc-600">{portal.description}</p>
            </div>
            <p className="mt-6 text-xs font-semibold uppercase tracking-wider text-zinc-950">
              Open portal →
            </p>
          </Link>
        ))}
      </div>
    </main>
  );
}

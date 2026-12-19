"use client";

import Link from "next/link";
import {
  AlertTriangle,
  CalendarDays,
  ChevronRight,
  ClipboardCheck,
  Users,
} from "lucide-react";
import { AvailabilityToggle } from "@/features/instructor/components/availability-toggle";
import {
  CheckSealSvg,
  NotebookSvg,
  SpeedGaugeSvg,
  SteeringWheelSvg,
} from "@/features/instructor/components/card-svgs";
import { LessonActions } from "@/features/instructor/components/lesson-actions";
import { LessonCard } from "@/features/instructor/components/lesson-card";
import { PageHeader } from "@/features/instructor/components/page-header";
import { StatCard } from "@/features/instructor/components/stat-card";
import { EmptyCard, ErrorCard, LoadingCards } from "@/features/instructor/components/state-views";
import { useInstructorDashboard } from "@/features/instructor/hooks/use-instructor-dashboard";

const QUICK_MENU = [
  {
    title: "Log Lesson Notes",
    subtitle: "Rate driving skills",
    href: "/instructor/progress-notes",
    icon: ClipboardCheck,
    accent: "text-zinc-950",
  },
  {
    title: "My Timetable",
    subtitle: "Day & week schedule",
    href: "/instructor/timetable",
    icon: CalendarDays,
    accent: "text-zinc-950",
  },
  {
    title: "Learner History",
    subtitle: "Check weak skills",
    href: "/instructor/learners",
    icon: Users,
    accent: "text-zinc-950",
  },
  {
    title: "Report Breakdown",
    subtitle: "Alert office urgently",
    href: "/instructor/breakdowns",
    icon: AlertTriangle,
    accent: "text-red-600",
  },
];

export default function InstructorDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useInstructorDashboard();

  return (
    <div className="space-y-8">
      <PageHeader
        title="Today"
        subtitle="Your lessons, quick menu actions, availability, and monthly hours."
        action={
          <Link
            href="/instructor/timetable"
            prefetch={true}
            className="fg-press inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-zinc-950 px-5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            <CalendarDays className="h-4 w-4" />
            Open Timetable
          </Link>
        }
      />

      {/* Intuitive 1-Tap Menu Strip */}
      <section aria-label="Quick menu">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_MENU.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className="fg-card fg-press group flex items-center justify-between rounded-xl border border-zinc-200 bg-white px-4 py-3.5 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 group-hover:border-zinc-950 group-hover:bg-zinc-950 group-hover:text-white transition-colors duration-100">
                    <Icon className={`h-4 w-4 ${item.accent} group-hover:text-white`} />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-zinc-950">{item.title}</p>
                    <p className="text-xs text-zinc-500">{item.subtitle}</p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 text-zinc-400 transition-transform duration-100 group-hover:translate-x-0.5 group-hover:text-zinc-950" />
              </Link>
            );
          })}
        </div>
      </section>

      {isLoading && <LoadingCards count={3} />}

      {isError && (
        <ErrorCard
          message={error instanceof Error ? error.message : "Could not load your dashboard."}
          onRetry={() => void refetch()}
        />
      )}

      {data && (
        <>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Today's lessons"
              value={data.today_lessons_count}
              helper={data.shift ? `${data.shift.replace("_", " ").toLowerCase()} shift` : undefined}
              illustration={<SteeringWheelSvg className="h-12 w-12" />}
            />
            <StatCard
              label="Notes to write"
              value={data.pending_notes_count}
              helper={data.pending_notes_count > 0 ? "Tap a lesson to log it" : "All caught up"}
              tone={data.pending_notes_count > 0 ? "inverted" : "default"}
              illustration={<NotebookSvg className="h-12 w-12" />}
            />
            <StatCard
              label="Completed"
              value={data.completed_this_month}
              helper="Lessons this month"
              illustration={<CheckSealSvg className="h-12 w-12" />}
            />
            <StatCard
              label="Hours taught"
              value={data.hours_taught_this_month.toFixed(1)}
              helper="Used for your payout"
              illustration={<SpeedGaugeSvg className="h-12 w-12" />}
            />
          </div>

          <AvailabilityToggle isOnLeave={data.is_on_leave} leaveNote={data.leave_note} />

          <section className="space-y-4" aria-label="Today's lessons">
            <h2 className="text-lg font-bold tracking-tight text-zinc-950">
              Today&apos;s lessons
            </h2>
            {data.today_lessons.length === 0 ? (
              <EmptyCard message="No lessons scheduled for today." hint="Enjoy the break!" />
            ) : (
              <div className="grid gap-5 lg:grid-cols-2">
                {data.today_lessons.map((lesson) => (
                  <LessonCard
                    key={lesson.id}
                    lesson={lesson}
                    highlight={lesson.id === data.next_lesson_id}
                  >
                    <LessonActions lesson={lesson} />
                  </LessonCard>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}

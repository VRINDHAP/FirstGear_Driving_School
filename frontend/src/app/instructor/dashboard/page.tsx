"use client";

import Link from "next/link";
import { CalendarDays } from "lucide-react";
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

export default function InstructorDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useInstructorDashboard();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Today"
        subtitle="Your lessons, shift availability and monthly teaching hours."
        action={
          <Link
            href="/instructor/timetable"
            className="fg-press inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
          >
            <CalendarDays className="h-4 w-4" />
            Open Timetable
          </Link>
        }
      />

      {isLoading && <LoadingCards count={3} />}

      {isError && (
        <ErrorCard
          message={error instanceof Error ? error.message : "Could not load your dashboard."}
          onRetry={() => void refetch()}
        />
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

          <section className="space-y-3" aria-label="Today's lessons">
            <h2 className="text-lg font-bold tracking-tight text-zinc-950">
              Today&apos;s lessons
            </h2>
            {data.today_lessons.length === 0 ? (
              <EmptyCard message="No lessons scheduled for today." hint="Enjoy the break!" />
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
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

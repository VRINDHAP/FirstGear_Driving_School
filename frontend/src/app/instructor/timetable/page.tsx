"use client";

// Timetable: React Big Calendar (shared component) + a lesson card for the selected event.
import { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LessonActions } from "@/features/instructor/components/lesson-actions";

// Lazy-load React Big Calendar only on calendar routes so other pages stay blazing fast.
const TimetableCalendar = dynamic(
  () => import("@/components/shared/timetable-calendar").then((m) => m.TimetableCalendar),
  {
    ssr: false,
    loading: () => <div className="h-[640px] animate-pulse rounded-xl border border-zinc-200 bg-white" />,
  }
);
import { LessonCard } from "@/features/instructor/components/lesson-card";
import { PageHeader } from "@/features/instructor/components/page-header";
import { EmptyCard, ErrorCard, LoadingCards } from "@/features/instructor/components/state-views";
import { useInstructorTimetable } from "@/features/instructor/hooks/use-instructor-timetable";
import { lessonKindLabel } from "@/features/instructor/utils";
import type { CalendarLessonEvent } from "@/types/shared";

export default function InstructorTimetablePage() {
  const { data: lessons = [], isLoading, isError, error, refetch } = useInstructorTimetable();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Cancelled lessons free the slot, so they are hidden from the calendar.
  const visibleLessons = useMemo(
    () => lessons.filter((l) => l.status !== "CANCELLED" && l.status !== "LATE_CANCELLED"),
    [lessons]
  );

  // Calendar events are derived from the API data (never stored separately → no stale copies).
  const events: CalendarLessonEvent[] = useMemo(
    () =>
      visibleLessons.map((lesson) => ({
        id: lesson.id,
        title: `${lesson.learner_name} · ${lesson.vehicle_code} · ${lessonKindLabel(lesson.lesson_kind)}`,
        start: new Date(lesson.start_time),
        end: new Date(lesson.end_time),
        status: lesson.status,
        vehicleCode: lesson.vehicle_code,
        learnerName: lesson.learner_name,
        pickupRequired: lesson.pickup_required,
      })),
    [visibleLessons]
  );

  const selected = visibleLessons.find((l) => l.id === selectedId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Timetable"
        subtitle="Tap a lesson to see the learner, vehicle and pick-up details."
        action={
          <Link
            href="/instructor/breakdowns"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-950 hover:bg-zinc-50"
          >
            Report Breakdown
          </Link>
        }
      />

      {isLoading && <LoadingCards count={1} height="h-96" />}

      {isError && (
        <ErrorCard
          message={error instanceof Error ? error.message : "Could not load your timetable."}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && (
        <>
          {selected && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-zinc-950">Selected lesson</h2>
                <Button variant="ghost" size="sm" onClick={() => setSelectedId(null)} aria-label="Close details">
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <LessonCard lesson={selected}>
                <LessonActions lesson={selected} />
              </LessonCard>
            </div>
          )}

          {events.length === 0 ? (
            <EmptyCard message="No lessons in this period." hint="New bookings appear here automatically." />
          ) : (
            <TimetableCalendar events={events} defaultView="day" onSelectEvent={(e) => setSelectedId(e.id)} />
          )}
        </>
      )}
    </div>
  );
}

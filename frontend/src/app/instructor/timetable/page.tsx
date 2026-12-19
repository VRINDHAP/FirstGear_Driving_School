"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertCircle, Car, Clock, MapPin, Phone, Play, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TimetableCalendar } from "@/components/shared/timetable-calendar";
import { LessonStatusBadge } from "@/features/instructor/components/status-badge";
import {
  useInstructorTimetable,
  useStartLesson,
} from "@/features/instructor/hooks/use-instructor-timetable";
import type { InstructorLessonItem } from "@/features/instructor/types";
import type { CalendarLessonEvent } from "@/types/shared";

function formatISTDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

export default function InstructorTimetablePage() {
  const { data: lessons = [], isLoading, isError, error, refetch } = useInstructorTimetable();
  const startLesson = useStartLesson();
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);

  const events: CalendarLessonEvent[] = useMemo(
    () =>
      lessons.map((lesson) => ({
        id: lesson.id,
        title: `${lesson.learner_name} • ${lesson.vehicle_code}`,
        start: new Date(lesson.start_time),
        end: new Date(lesson.end_time),
        status: lesson.status,
        vehicleCode: lesson.vehicle_code,
        learnerName: lesson.learner_name,
        pickupRequired: lesson.pickup_required,
      })),
    [lessons]
  );

  const selectedLesson: InstructorLessonItem | undefined = useMemo(
    () => lessons.find((l) => l.id === selectedLessonId),
    [lessons, selectedLessonId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My Timetable</h1>
          <p className="text-sm text-slate-500">
            Daily and weekly lesson schedule with learner pick-up addresses and vehicle details.
          </p>
        </div>
        <Link
          href="/instructor/breakdowns"
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50"
        >
          Report Breakdown
        </Link>
      </div>

      {isLoading && (
        <div className="h-[640px] animate-pulse rounded-lg border border-slate-200 bg-white" />
      )}

      {isError && (
        <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error instanceof Error ? error.message : "Failed to load timetable."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !isError && (
        <div className="space-y-4">
          {selectedLesson && (
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-base font-semibold text-slate-900">
                      {selectedLesson.learner_name}
                    </CardTitle>
                    <LessonStatusBadge status={selectedLesson.status} />
                  </div>
                  <p className="text-xs text-slate-500">
                    {selectedLesson.lesson_kind.replace("_", " ")} lesson
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedLessonId(null)}
                  aria-label="Close lesson details"
                >
                  <X className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock className="h-4 w-4 text-slate-400" />
                    {formatISTDateTime(selectedLesson.start_time)} ({selectedLesson.duration_mins} min)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Car className="h-4 w-4 text-slate-400" />
                    {selectedLesson.vehicle_code} ({selectedLesson.vehicle_reg_no})
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Phone className="h-4 w-4 text-slate-400" />
                    {selectedLesson.learner_phone}
                  </span>
                </div>

                {selectedLesson.pickup_required && selectedLesson.pickup_address && (
                  <p className="inline-flex items-start gap-1.5 text-sm text-slate-600">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <span>Pick-up: {selectedLesson.pickup_address}</span>
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {selectedLesson.status === "SCHEDULED" && (
                    <Button
                      size="sm"
                      disabled={startLesson.isPending}
                      onClick={() => startLesson.mutate(selectedLesson.id)}
                      className="min-h-10 gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
                    >
                      <Play className="h-4 w-4" />
                      {startLesson.isPending ? "Starting..." : "Start Lesson"}
                    </Button>
                  )}
                  <Link
                    href={`/instructor/progress-notes?lessonId=${selectedLesson.id}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 hover:bg-slate-50"
                  >
                    Log Progress Notes
                  </Link>
                </div>
              </CardContent>
            </Card>
          )}

          {events.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-white p-10 text-center">
              <p className="text-sm text-slate-600">
                No lessons assigned in the selected range yet.
              </p>
            </div>
          ) : (
            <TimetableCalendar
              events={events}
              defaultView="day"
              onSelectEvent={(event) => setSelectedLessonId(event.id)}
            />
          )}
        </div>
      )}
    </div>
  );
}

"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertCircle, CalendarDays, List, RefreshCw, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fetchTimetable } from "@/features/staff/api";
import type { LessonStatus } from "@/features/staff/types";
import type { CalendarLessonEvent } from "@/types/shared";

// Lazy-load React Big Calendar only on calendar routes so navigation stays fast.
const TimetableCalendar = dynamic(
  () => import("@/components/shared/timetable-calendar").then((m) => m.TimetableCalendar),
  {
    ssr: false,
    loading: () => (
      <div className="h-[660px] animate-pulse rounded-xl border border-zinc-200 bg-white" />
    ),
  }
);

function getLessonBadgeClass(status: LessonStatus) {
  if (status === "COMPLETED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "IN_PROGRESS" || status === "LATE_CANCELLED") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (status === "NO_SHOW" || status === "CANCELLED") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-zinc-200 bg-zinc-100 text-zinc-700";
}

function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function StaffTimetablePage() {
  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");
  const [dateFilter, setDateFilter] = useState("");
  const [instructorFilter, setInstructorFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);

  const timetableQuery = useQuery({
    queryKey: ["timetable", "staff", dateFilter, statusFilter, instructorFilter],
    queryFn: () =>
      fetchTimetable({
        date: dateFilter,
        status: statusFilter,
        instructor_id: instructorFilter,
      }),
    staleTime: 15_000,
  });

  const data = timetableQuery.data?.data ?? null;
  const lessons = data?.lessons ?? [];
  const instructors = data?.options.instructors ?? [];

  const calendarEvents = useMemo<CalendarLessonEvent[]>(() => {
    const visible =
      statusFilter === "ALL"
        ? lessons.filter(
            (l) =>
              l.status !== "CANCELLED" &&
              l.status !== "LATE_CANCELLED" &&
              l.status !== "NO_SHOW"
          )
        : lessons;

    return visible.map((l) => ({
      id: l.id,
      title: `${l.learner?.user?.full_name || "Learner"} • ${l.instructor?.user?.full_name || "Instructor"} (${l.vehicle?.code || "—"})`,
      start: new Date(l.start_time),
      end: new Date(l.end_time),
      status: l.status,
      instructorName: l.instructor?.user?.full_name || "",
      vehicleCode: l.vehicle?.code || "",
      learnerName: l.learner?.user?.full_name || "",
      pickupRequired: Boolean(l.pickup_required),
    }));
  }, [lessons, statusFilter]);

  const selectedLesson = useMemo(
    () => lessons.find((l) => l.id === selectedLessonId) ?? null,
    [lessons, selectedLessonId]
  );

  const hasActiveFilters =
    dateFilter !== "" || instructorFilter !== "ALL" || statusFilter !== "ALL";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
            Timetable
          </h1>
          <p className="text-sm text-zinc-500">
            Overview of all scheduled driving classes across instructors and vehicles (IST).
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void timetableQuery.refetch()}
          disabled={timetableQuery.isFetching}
          className="w-fit gap-1.5 border-zinc-300 bg-white text-zinc-900"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${timetableQuery.isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {/* Error State */}
      {timetableQuery.isError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              {timetableQuery.error instanceof Error
                ? timetableQuery.error.message
                : "Could not load timetable."}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void timetableQuery.refetch()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {/* Filter Bar + Calendar / List Toggle */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter lessons by date"
            className="h-10 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-800 focus:border-zinc-950 focus:outline-none"
          />

          <select
            value={instructorFilter}
            onChange={(e) => setInstructorFilter(e.target.value)}
            aria-label="Filter lessons by instructor"
            className="h-10 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-800 focus:border-zinc-950 focus:outline-none"
          >
            <option value="ALL">All Instructors</option>
            {instructors.map((i) => (
              <option key={i.id} value={i.id}>
                {i.full_name} ({i.shift}){i.is_on_leave ? " — Leave" : ""}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter lessons by status"
            className="h-10 rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-800 focus:border-zinc-950 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="LATE_CANCELLED">Late Cancelled</option>
            <option value="NO_SHOW">No Show</option>
          </select>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setDateFilter("");
                setInstructorFilter("ALL");
                setStatusFilter("ALL");
              }}
              className="h-10 border-zinc-300 bg-white text-zinc-900"
            >
              Clear Filters
            </Button>
          )}
        </div>

        <div className="inline-flex w-fit rounded-md border border-zinc-300 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            className={
              viewMode === "calendar"
                ? "inline-flex items-center gap-1.5 rounded bg-zinc-950 px-3 py-1.5 text-sm font-medium text-white"
                : "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-950"
            }
          >
            <CalendarDays className="h-4 w-4" />
            Calendar
          </button>
          <button
            type="button"
            onClick={() => setViewMode("list")}
            className={
              viewMode === "list"
                ? "inline-flex items-center gap-1.5 rounded bg-zinc-950 px-3 py-1.5 text-sm font-medium text-white"
                : "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-950"
            }
          >
            <List className="h-4 w-4" />
            List
          </button>
        </div>
      </div>

      {/* Calendar View */}
      {viewMode === "calendar" ? (
        <div className="space-y-3">
          {selectedLesson && (
            <Card className="border-zinc-200 bg-white shadow-sm">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-base text-zinc-950">
                      {selectedLesson.learner?.user?.full_name || "Learner"}
                    </CardTitle>
                    <CardDescription className="tabular-nums text-xs text-zinc-500">
                      {formatDateTime(selectedLesson.start_time)} ({selectedLesson.duration_mins}{" "}
                      mins) · {selectedLesson.lesson_kind}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge className={getLessonBadgeClass(selectedLesson.status)}>
                      {selectedLesson.status}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => setSelectedLessonId(null)}
                      aria-label="Close lesson details"
                      className="rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-zinc-700">
                <p>
                  <span className="font-medium text-zinc-950">Instructor:</span>{" "}
                  {selectedLesson.instructor?.user?.full_name || "—"}
                </p>
                <p>
                  <span className="font-medium text-zinc-950">Vehicle:</span>{" "}
                  {selectedLesson.vehicle?.code || "—"}
                  {selectedLesson.vehicle?.model_name
                    ? ` — ${selectedLesson.vehicle.model_name}`
                    : ""}
                </p>
                {selectedLesson.pickup_required && (
                  <p>
                    <span className="font-medium text-zinc-950">Pick-up:</span>{" "}
                    {selectedLesson.pickup_address || "Required"}
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <div className="flex flex-wrap items-center gap-4 text-xs text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-zinc-950" />
              Scheduled
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-600" />
              In Progress
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" />
              Completed
            </span>
            <span className="text-zinc-400">
              • Cancelled slots are hidden under &ldquo;All Statuses&rdquo;
            </span>
          </div>

          {timetableQuery.isLoading ? (
            <div className="h-[660px] animate-pulse rounded-xl border border-zinc-200 bg-white" />
          ) : (
            <TimetableCalendar
              events={calendarEvents}
              defaultView="week"
              onSelectEvent={(event) => setSelectedLessonId(event.id)}
            />
          )}
        </div>
      ) : (
        /* List View */
        <Card className="border-zinc-200 bg-white shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg text-zinc-950">
              Scheduled Classes ({lessons.length})
            </CardTitle>
            <CardDescription className="text-zinc-500">
              Read-only list of all scheduled lessons.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {timetableQuery.isLoading ? (
              <p className="py-4 text-sm text-zinc-500">Loading timetable...</p>
            ) : lessons.length === 0 ? (
              <p className="py-4 text-sm text-zinc-500">
                No classes found for the selected filter.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-zinc-500">
                      <th className="py-2 pr-4 font-medium">Time (IST)</th>
                      <th className="py-2 pr-4 font-medium">Learner</th>
                      <th className="py-2 pr-4 font-medium">Instructor</th>
                      <th className="py-2 pr-4 font-medium">Vehicle</th>
                      <th className="py-2 pr-4 font-medium">Type</th>
                      <th className="py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lessons.map((lesson) => (
                      <tr key={lesson.id} className="border-b border-zinc-100">
                        <td className="py-3 pr-4 tabular-nums text-zinc-800">
                          <div className="whitespace-nowrap">
                            {formatDateTime(lesson.start_time)}
                          </div>
                          <div className="text-xs text-zinc-500">
                            {lesson.duration_mins} mins
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-zinc-950">
                            {lesson.learner?.user?.full_name || "Unknown"}
                          </div>
                          <div className="text-xs text-zinc-500">
                            {lesson.pickup_required
                              ? `Pickup: ${lesson.pickup_address || "Required"}`
                              : lesson.learner?.user?.phone || ""}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-zinc-700">
                          {lesson.instructor?.user?.full_name || "—"}
                        </td>
                        <td className="py-3 pr-4 text-zinc-700">
                          {lesson.vehicle?.code || "—"}
                        </td>
                        <td className="py-3 pr-4 text-zinc-700">{lesson.lesson_kind}</td>
                        <td className="py-3">
                          <Badge className={getLessonBadgeClass(lesson.status)}>
                            {lesson.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

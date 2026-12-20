"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertCircle, CalendarDays, List, Plus, RefreshCw, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  createLesson,
  fetchTimetable,
  updateLessonStatus,
} from "@/features/staff/api";
import type {
  LessonKind,
  LessonStatus,
  StaffLessonItem,
  TimetableResponse,
} from "@/features/staff/types";
import type { CalendarLessonEvent } from "@/types/shared";

// Lazy-load React Big Calendar only on calendar routes so navigation stays fast.
const TimetableCalendar = dynamic(
  () => import("@/components/shared/timetable-calendar").then((m) => m.TimetableCalendar),
  {
    ssr: false,
    loading: () => (
      <div className="h-[660px] animate-pulse rounded-xl border border-slate-200 bg-white" />
    ),
  }
);

function getLessonBadgeClass(status: LessonStatus) {
  if (status === "COMPLETED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "IN_PROGRESS") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "LATE_CANCELLED") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "NO_SHOW" || status === "CANCELLED") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toDatetimeLocal(value: Date | string) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    date.getFullYear() +
    "-" +
    pad(date.getMonth() + 1) +
    "-" +
    pad(date.getDate()) +
    "T" +
    pad(date.getHours()) +
    ":" +
    pad(date.getMinutes())
  );
}

export default function StaffTimetablePage() {
  // View mode
  const [viewMode, setViewMode] = useState<"calendar" | "list">("calendar");

  // Filters
  const [instructorFilter, setInstructorFilter] = useState("");
  const [vehicleFilter, setVehicleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [dateFilter, setDateFilter] = useState("");

  // Data state
  const [data, setData] = useState<TimetableResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [updatingRowId, setUpdatingRowId] = useState<string | null>(null);

  // Modal state (shared for Schedule New Lesson + Manage Existing Lesson)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLesson, setEditingLesson] = useState<StaffLessonItem | null>(null);
  const [modalError, setModalError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Form fields inside modal
  const [learnerId, setLearnerId] = useState("");
  const [instructorId, setInstructorId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [startTime, setStartTime] = useState("");
  const [durationMins, setDurationMins] = useState("45");
  const [lessonKind, setLessonKind] = useState<LessonKind>("REGULAR");
  const [lessonStatus, setLessonStatus] = useState<LessonStatus>("SCHEDULED");
  const [pickupRequired, setPickupRequired] = useState(false);
  const [pickupAddress, setPickupAddress] = useState("");
  const [cancellationReason, setCancellationReason] = useState("");

  const loadTimetable = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await fetchTimetable({
        date: viewMode === "list" ? dateFilter : "",
        status: statusFilter,
        instructor_id: instructorFilter,
        vehicle_id: vehicleFilter,
      });
      setData(response.data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load timetable."
      );
    } finally {
      setIsLoading(false);
    }
  }, [dateFilter, instructorFilter, statusFilter, vehicleFilter, viewMode]);

  useEffect(() => {
    void loadTimetable();
  }, [loadTimetable]);

  // Close modal with Escape key
  useEffect(() => {
    if (!modalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeModal();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  function openCreateModal(prefillStart?: Date) {
    setEditingLesson(null);
    setLearnerId("");
    setInstructorId(instructorFilter || "");
    setVehicleId(vehicleFilter || "");
    setStartTime(prefillStart ? toDatetimeLocal(prefillStart) : "");
    setDurationMins("45");
    setLessonKind("REGULAR");
    setLessonStatus("SCHEDULED");
    setPickupRequired(false);
    setPickupAddress("");
    setCancellationReason("");
    setModalError("");
    setModalOpen(true);
  }

  function openEditModal(lesson: StaffLessonItem) {
    setEditingLesson(lesson);
    setLearnerId(lesson.learner_id);
    setInstructorId(lesson.instructor_id);
    setVehicleId(lesson.vehicle_id);
    setStartTime(toDatetimeLocal(lesson.start_time));
    setDurationMins(String(lesson.duration_mins || 45));
    setLessonKind(lesson.lesson_kind);
    setLessonStatus(lesson.status);
    setPickupRequired(Boolean(lesson.pickup_required));
    setPickupAddress(lesson.pickup_address || "");
    setCancellationReason(lesson.cancellation_reason || "");
    setModalError("");
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingLesson(null);
    setModalError("");
    setIsSaving(false);
  }

  function handleLearnerChange(nextLearnerId: string) {
    setLearnerId(nextLearnerId);
    const learner = data?.options.learners.find((l) => l.id === nextLearnerId);
    if (learner) {
      setPickupRequired(learner.needs_pickup);
      setPickupAddress(learner.pickup_address || "");
    }
  }

  async function handleModalSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setModalError("");
    setSuccessMessage("");

    if (!instructorId || !vehicleId || !startTime) {
      setModalError("Instructor, vehicle, and start date/time are required.");
      return;
    }

    const parsedStart = new Date(startTime);
    if (Number.isNaN(parsedStart.getTime())) {
      setModalError("Please enter a valid start date and time.");
      return;
    }

    const numericDuration = Number(durationMins) || 45;
    if (numericDuration <= 0 || numericDuration > 240) {
      setModalError("Duration must be between 1 and 240 minutes.");
      return;
    }

    setIsSaving(true);
    try {
      if (editingLesson) {
        await updateLessonStatus(editingLesson.id, {
          instructor_id: instructorId,
          vehicle_id: vehicleId,
          lesson_kind: lessonKind,
          status: lessonStatus,
          start_time: parsedStart.toISOString(),
          duration_mins: numericDuration,
          pickup_required: pickupRequired,
          pickup_address: pickupAddress.trim(),
          cancellation_reason: cancellationReason.trim(),
        });
        setSuccessMessage("Lesson updated successfully.");
      } else {
        if (!learnerId) {
          setModalError("Please select a learner.");
          setIsSaving(false);
          return;
        }
        await createLesson({
          learner_id: learnerId,
          instructor_id: instructorId,
          vehicle_id: vehicleId,
          start_time: parsedStart.toISOString(),
          duration_mins: numericDuration,
          lesson_kind: lessonKind,
          pickup_required: pickupRequired,
          pickup_address: pickupAddress.trim(),
        });
        setSuccessMessage("Lesson scheduled successfully.");
      }

      closeModal();
      await loadTimetable();
    } catch (error) {
      setModalError(
        error instanceof Error ? error.message : "Could not save lesson. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleQuickStatusChange(lessonId: string, status: LessonStatus) {
    setErrorMessage("");
    setSuccessMessage("");
    setUpdatingRowId(lessonId);
    try {
      await updateLessonStatus(lessonId, { status });
      setSuccessMessage("Lesson status updated to " + status + ".");
      await loadTimetable();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not update lesson status."
      );
    } finally {
      setUpdatingRowId(null);
    }
  }

  const lessons = data?.lessons || [];
  const learners = data?.options.learners || [];
  const instructors = data?.options.instructors || [];
  const vehicles = data?.options.vehicles || [];

  // Summary counts
  const counts = useMemo(() => {
    return {
      total: lessons.length,
      scheduled: lessons.filter((l) => l.status === "SCHEDULED").length,
      inProgress: lessons.filter((l) => l.status === "IN_PROGRESS").length,
      completed: lessons.filter((l) => l.status === "COMPLETED").length,
      cancelled: lessons.filter(
        (l) => l.status === "CANCELLED" || l.status === "LATE_CANCELLED" || l.status === "NO_SHOW"
      ).length,
    };
  }, [lessons]);

  // Hide cancelled/no-show slots on calendar when viewing ALL so freed slots appear open.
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

  const hasActiveFilters =
    instructorFilter !== "" ||
    vehicleFilter !== "" ||
    statusFilter !== "ALL" ||
    (viewMode === "list" && dateFilter !== "");

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Timetable
          </h1>
          <p className="text-sm text-slate-500">
            Front-desk calendar (6 AM – 8 PM). Click any empty slot to book, or any lesson to manage or reassign.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => openCreateModal()}
          className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Schedule Lesson
        </Button>
      </div>

      {/* Error Message */}
      {errorMessage !== "" && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadTimetable()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {/* Success Message */}
      {successMessage !== "" && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {successMessage}
        </div>
      )}

      {/* Compact Counts + Legend */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="py-4">
            <CardDescription className="text-slate-500">Scheduled</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-slate-900">
              {isLoading ? "..." : counts.scheduled}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="py-4">
            <CardDescription className="text-slate-500">In Progress</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-amber-700">
              {isLoading ? "..." : counts.inProgress}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="py-4">
            <CardDescription className="text-slate-500">Completed</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-emerald-700">
              {isLoading ? "..." : counts.completed}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="py-4">
            <CardDescription className="text-slate-500">Cancelled / Missed</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-red-700">
              {isLoading ? "..." : counts.cancelled}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Filters & View Toggle */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by instructor"
            value={instructorFilter}
            onChange={(e) => setInstructorFilter(e.target.value)}
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Instructors</option>
            {instructors.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.full_name}
                {inst.is_on_leave ? " (ON LEAVE)" : ""}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by vehicle"
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Vehicles</option>
            {vehicles.map((veh) => (
              <option key={veh.id} value={veh.id}>
                {veh.code} — {veh.model_name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="LATE_CANCELLED">Late Cancelled</option>
            <option value="NO_SHOW">No Show</option>
          </select>

          {viewMode === "list" && (
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Filter by date"
              className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
            />
          )}

          {hasActiveFilters && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setInstructorFilter("");
                setVehicleFilter("");
                setStatusFilter("ALL");
                setDateFilter("");
              }}
              className="h-10 bg-white"
            >
              Clear Filters
            </Button>
          )}
        </div>

        {/* Calendar / List Switcher */}
        <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5">
          <button
            type="button"
            onClick={() => setViewMode("calendar")}
            className={
              viewMode === "calendar"
                ? "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium bg-slate-900 text-white"
                : "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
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
                ? "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium bg-slate-900 text-white"
                : "inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
            }
          >
            <List className="h-4 w-4" />
            List
          </button>
        </div>
      </div>

      {/* Main Surface: Calendar View or List View */}
      {isLoading ? (
        <div className="h-[660px] animate-pulse rounded-xl border border-slate-200 bg-white" />
      ) : viewMode === "calendar" ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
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
            <span className="text-slate-400">
              • Cancelled slots are hidden in &ldquo;All Statuses&rdquo; so open times stay clear
            </span>
          </div>

          <TimetableCalendar
            events={calendarEvents}
            defaultView="week"
            selectable
            onSelectSlot={(slot) => openCreateModal(slot.start)}
            onSelectEvent={(event) => {
              const found = lessons.find((l) => l.id === event.id);
              if (found) openEditModal(found);
            }}
          />
        </div>
      ) : (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardTitle className="text-lg text-slate-900">All Scheduled Lessons</CardTitle>
            <CardDescription className="text-slate-500">
              Quickly change status inline or click Manage to reassign instructor, vehicle, or time.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {lessons.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No lessons found for the selected filters.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4 font-medium">Time</th>
                      <th className="py-2 pr-4 font-medium">Learner</th>
                      <th className="py-2 pr-4 font-medium">Instructor</th>
                      <th className="py-2 pr-4 font-medium">Vehicle</th>
                      <th className="py-2 pr-4 font-medium">Type</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lessons.map((lesson) => (
                      <tr key={lesson.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                        <td className="py-3 pr-4 tabular-nums text-slate-700">
                          <div>{formatDateTime(lesson.start_time)}</div>
                          <div className="text-xs text-slate-500">{lesson.duration_mins} mins</div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">
                            {lesson.learner?.user?.full_name || "Unknown"}
                          </div>
                          <div className="text-xs text-slate-500">
                            {lesson.pickup_required
                              ? `Pickup: ${lesson.pickup_address || "Required"}`
                              : lesson.learner?.user?.phone || ""}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {lesson.instructor?.user?.full_name || "—"}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {lesson.vehicle?.code || "—"}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">{lesson.lesson_kind}</td>
                        <td className="py-3 pr-4">
                          <Badge className={getLessonBadgeClass(lesson.status)}>
                            {lesson.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            <select
                              value={lesson.status}
                              disabled={updatingRowId === lesson.id}
                              onChange={(e) =>
                                void handleQuickStatusChange(
                                  lesson.id,
                                  e.target.value as LessonStatus
                                )
                              }
                              aria-label="Quick update lesson status"
                              className="h-9 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
                            >
                              <option value="SCHEDULED">SCHEDULED</option>
                              <option value="IN_PROGRESS">IN_PROGRESS</option>
                              <option value="COMPLETED">COMPLETED</option>
                              <option value="CANCELLED">CANCELLED</option>
                              <option value="LATE_CANCELLED">LATE_CANCELLED</option>
                              <option value="NO_SHOW">NO_SHOW</option>
                            </select>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => openEditModal(lesson)}
                              className="bg-white"
                            >
                              Manage
                            </Button>
                          </div>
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

      {/* Schedule / Manage Lesson Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={closeModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="lesson-modal-title"
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 id="lesson-modal-title" className="text-lg font-semibold text-slate-900">
                  {editingLesson ? "Manage Lesson" : "Schedule New Lesson"}
                </h2>
                <p className="text-xs text-slate-500">
                  {editingLesson
                    ? `${editingLesson.learner?.user?.full_name || "Learner"}${
                        editingLesson.learner?.user?.phone
                          ? ` • ${editingLesson.learner.user.phone}`
                          : ""
                      }`
                    : "Double-booking the same instructor or vehicle is blocked automatically."}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="space-y-4 px-6 py-5">
              {modalError !== "" && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {modalError}
                </div>
              )}

              {editingLesson?.enrollment && (
                <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                  Course:{" "}
                  <strong className="text-slate-900">
                    {editingLesson.enrollment.course?.name || "Active course"}
                  </strong>{" "}
                  • Lessons remaining:{" "}
                  <strong className="tabular-nums text-slate-900">
                    {editingLesson.enrollment.lessons_remaining}
                  </strong>
                </div>
              )}

              {!editingLesson && (
                <div className="space-y-1">
                  <label htmlFor="modal-learner" className="block text-sm font-medium text-slate-700">
                    Learner *
                  </label>
                  <select
                    id="modal-learner"
                    value={learnerId}
                    onChange={(e) => handleLearnerChange(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="">Select learner...</option>
                    {learners.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.full_name} ({l.phone})
                        {l.course_name ? ` — ${l.course_name}` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="modal-instructor" className="block text-sm font-medium text-slate-700">
                    Instructor *
                  </label>
                  <select
                    id="modal-instructor"
                    value={instructorId}
                    onChange={(e) => setInstructorId(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="">Select instructor...</option>
                    {instructors.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.full_name} ({i.shift})
                        {i.is_on_leave ? " — ON LEAVE" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="modal-vehicle" className="block text-sm font-medium text-slate-700">
                    Vehicle *
                  </label>
                  <select
                    id="modal-vehicle"
                    value={vehicleId}
                    onChange={(e) => setVehicleId(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="">Select vehicle...</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.code} — {v.model_name}
                        {v.status !== "AVAILABLE" ? ` (${v.status})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="modal-start" className="block text-sm font-medium text-slate-700">
                    Start Date &amp; Time *
                  </label>
                  <input
                    id="modal-start"
                    type="datetime-local"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="modal-duration" className="block text-sm font-medium text-slate-700">
                    Duration (mins)
                  </label>
                  <input
                    id="modal-duration"
                    type="number"
                    min={15}
                    max={240}
                    value={durationMins}
                    onChange={(e) => setDurationMins(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="modal-kind" className="block text-sm font-medium text-slate-700">
                    Lesson Type
                  </label>
                  <select
                    id="modal-kind"
                    value={lessonKind}
                    onChange={(e) => setLessonKind(e.target.value as LessonKind)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="REGULAR">Regular</option>
                    <option value="TRIAL">Trial</option>
                    <option value="SIMULATOR">Simulator</option>
                    <option value="THEORY">Theory</option>
                    <option value="EXTRA">Extra</option>
                    <option value="REFRESHER">Refresher</option>
                    <option value="RTO_TEST">RTO Test</option>
                  </select>
                </div>

                {editingLesson && (
                  <div className="space-y-1">
                    <label htmlFor="modal-status" className="block text-sm font-medium text-slate-700">
                      Status
                    </label>
                    <select
                      id="modal-status"
                      value={lessonStatus}
                      onChange={(e) => setLessonStatus(e.target.value as LessonStatus)}
                      className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    >
                      <option value="SCHEDULED">Scheduled</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                      <option value="LATE_CANCELLED">Late Cancelled</option>
                      <option value="NO_SHOW">No Show</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="modal-pickup" className="block text-sm font-medium text-slate-700">
                  Pick-up Address
                </label>
                <input
                  id="modal-pickup"
                  type="text"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="e.g., Kothrud Depot, Pune"
                  className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={pickupRequired}
                  onChange={(e) => setPickupRequired(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                Pick-up Required
              </label>

              {editingLesson &&
                (lessonStatus === "CANCELLED" || lessonStatus === "LATE_CANCELLED") && (
                  <div className="space-y-1">
                    <label
                      htmlFor="modal-cancel-reason"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Cancellation Reason
                    </label>
                    <input
                      id="modal-cancel-reason"
                      type="text"
                      value={cancellationReason}
                      onChange={(e) => setCancellationReason(e.target.value)}
                      placeholder="e.g., Learner requested reschedule"
                      className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                )}

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeModal}
                  disabled={isSaving}
                  className="bg-white"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="bg-blue-600 text-white hover:bg-blue-700"
                >
                  {isSaving
                    ? "Saving..."
                    : editingLesson
                      ? "Save Changes"
                      : "Schedule Lesson"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

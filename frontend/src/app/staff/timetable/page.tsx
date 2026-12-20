"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, RefreshCw, Users } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LessonTimePicker } from "@/components/shared/lesson-time-picker";
import {
  createLesson,
  fetchTimetable,
  updateLessonStatus,
} from "@/features/staff/api";
import type {
  LessonKind,
  LessonStatus,
  TimetableInstructorOption,
  TimetableVehicleOption,
} from "@/features/staff/types";

const SHIFT_WINDOWS: Record<string, [number, number]> = {
  MORNING: [6 * 60, 13 * 60],
  EVENING: [13 * 60, 20 * 60],
  FULL_DAY: [6 * 60, 20 * 60],
};

function formatShiftWindow(shift: string, fallback?: string) {
  if (fallback) return fallback;
  if (shift === "MORNING") return "6 AM – 1 PM";
  if (shift === "EVENING") return "1 PM – 8 PM";
  return "6 AM – 8 PM";
}

function getInstructorSkillsLabel(inst: TimetableInstructorOption) {
  if (inst.can_teach_car && inst.can_teach_scooter) return "Car & Scooter";
  if (inst.can_teach_car) return "Car only";
  if (inst.can_teach_scooter) return "Scooter only";
  return "Unassigned";
}

function isInstructorCompatibleWithVehicle(
  inst: TimetableInstructorOption | undefined,
  vehicle: TimetableVehicleOption | undefined
) {
  if (!inst || !vehicle) return true;
  if (vehicle.vehicle_kind === "CAR") return Boolean(inst.can_teach_car);
  return Boolean(inst.can_teach_scooter);
}

/** Converts a naive "YYYY-MM-DDTHH:mm" picker value explicitly as IST (+05:30) UTC ISO. */
function localIstInputToIso(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(trimmed)) {
    return new Date(trimmed).toISOString();
  }
  const normalized = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(trimmed)
    ? `${trimmed}:00+05:30`
    : `${trimmed}+05:30`;
  return new Date(normalized).toISOString();
}

function isTimeWithinInstructorShift(startLocal: string, durationMins: number, shift: string) {
  if (!startLocal || !startLocal.includes("T")) return true;
  const [, timePart] = startLocal.split("T");
  const [h, m] = timePart.split(":").map(Number);
  const startMin = (h || 0) * 60 + (m || 0);
  const endMin = startMin + (durationMins || 45);
  const [shiftStart, shiftEnd] = SHIFT_WINDOWS[shift] || SHIFT_WINDOWS.FULL_DAY;
  return startMin >= shiftStart && endMin <= shiftEnd;
}

function getLessonBadgeClass(status: LessonStatus) {
  if (status === "COMPLETED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "IN_PROGRESS") return "border-zinc-900 bg-zinc-900 text-white";
  if (status === "LATE_CANCELLED") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "NO_SHOW" || status === "CANCELLED") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-zinc-300 bg-zinc-100 text-zinc-800";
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
    hour12: true,
    timeZone: "Asia/Kolkata",
  });
}

export default function StaffTimetablePage() {
  const queryClient = useQueryClient();

  // Filters
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [instructorFilter, setInstructorFilter] = useState("ALL");

  // Feedback
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Add lesson form state
  const [learnerId, setLearnerId] = useState("");
  const [instructorId, setInstructorId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [startTime, setStartTime] = useState("");
  const [durationMins, setDurationMins] = useState("45");
  const [lessonKind, setLessonKind] = useState<LessonKind>("REGULAR");
  const [pickupRequired, setPickupRequired] = useState(false);
  const [pickupAddress, setPickupAddress] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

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
  const learners = data?.options.learners ?? [];
  const instructors = data?.options.instructors ?? [];
  const vehicles = data?.options.vehicles ?? [];

  const selectedInstructor = useMemo(
    () => instructors.find((i) => i.id === instructorId),
    [instructors, instructorId]
  );

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === vehicleId),
    [vehicles, vehicleId]
  );

  const activeLessonCountByInstructor = useMemo(() => {
    const counts = new Map<string, number>();
    for (const lesson of lessons) {
      if (lesson.status === "SCHEDULED" || lesson.status === "IN_PROGRESS") {
        counts.set(lesson.instructor_id, (counts.get(lesson.instructor_id) || 0) + 1);
      }
    }
    return counts;
  }, [lessons]);

  const shiftWarning = useMemo(() => {
    if (!selectedInstructor || !startTime) return "";
    const parsedDuration = Number(durationMins) || 45;
    if (!isTimeWithinInstructorShift(startTime, parsedDuration, selectedInstructor.shift)) {
      return `${selectedInstructor.full_name} works ${formatShiftWindow(
        selectedInstructor.shift,
        selectedInstructor.shift_label
      )} (${selectedInstructor.shift}).`;
    }
    return "";
  }, [selectedInstructor, startTime, durationMins]);

  async function refreshTimetable() {
    await queryClient.invalidateQueries({ queryKey: ["timetable"] });
  }

  function handleLearnerChange(nextLearnerId: string) {
    setLearnerId(nextLearnerId);
    const learner = learners.find((l) => l.id === nextLearnerId);
    if (learner) {
      setPickupRequired(learner.needs_pickup);
      setPickupAddress(learner.pickup_address || "");
    }
  }

  function handleInstructorChange(nextInstructorId: string) {
    setInstructorId(nextInstructorId);
    const nextInst = instructors.find((i) => i.id === nextInstructorId);
    if (nextInst && selectedVehicle && !isInstructorCompatibleWithVehicle(nextInst, selectedVehicle)) {
      setVehicleId("");
    }
  }

  async function handleCreateLesson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (!learnerId || !instructorId || !vehicleId || !startTime) {
      setErrorMessage("Learner, instructor, vehicle, and start time are required.");
      return;
    }

    if (selectedInstructor?.is_on_leave) {
      setErrorMessage(`${selectedInstructor.full_name} is currently marked on leave.`);
      return;
    }

    if (shiftWarning) {
      setErrorMessage(shiftWarning);
      return;
    }

    setIsSaving(true);
    try {
      await createLesson({
        learner_id: learnerId,
        instructor_id: instructorId,
        vehicle_id: vehicleId,
        start_time: localIstInputToIso(startTime),
        duration_mins: Number(durationMins) || 45,
        lesson_kind: lessonKind,
        pickup_required: pickupRequired,
        pickup_address: pickupAddress.trim(),
      });

      setStartTime("");
      setPickupAddress("");
      setPickupRequired(false);
      setSuccessMessage("Lesson scheduled successfully.");
      await refreshTimetable();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not schedule lesson."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdateLesson(
    lessonId: string,
    payload: { status?: LessonStatus; instructor_id?: string; vehicle_id?: string },
    successText: string
  ) {
    setErrorMessage("");
    setSuccessMessage("");
    setUpdatingId(lessonId);
    try {
      await updateLessonStatus(lessonId, payload);
      setSuccessMessage(successText);
      await refreshTimetable();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not update lesson."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const displayError =
    errorMessage ||
    (timetableQuery.isError
      ? timetableQuery.error instanceof Error
        ? timetableQuery.error.message
        : "Could not load timetable."
      : "");

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
            Timetable
          </h1>
          <p className="text-sm text-zinc-500">
            Assign any active instructor and compatible vehicle with shift, leave, and conflict checks (IST).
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

      {/* Error Message */}
      {displayError !== "" && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{displayError}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setErrorMessage("");
              void timetableQuery.refetch();
            }}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry
          </Button>
        </div>
      )}

      {/* Success Message */}
      {successMessage !== "" && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* Active Instructors Roster Strip */}
      <Card className="border-zinc-900 bg-zinc-950 text-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-zinc-400" />
              <CardTitle className="text-sm font-semibold tracking-tight text-white">
                Active Instructors ({instructors.length})
              </CardTitle>
            </div>
            {instructorFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => setInstructorFilter("ALL")}
                className="text-xs font-medium text-zinc-300 underline underline-offset-4 hover:text-white"
              >
                Show all instructors
              </button>
            )}
          </div>
          <CardDescription className="text-xs text-zinc-400">
            Click an instructor card to filter their timetable. Inactive and pending invite accounts are excluded automatically.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {timetableQuery.isLoading ? (
            <p className="text-xs text-zinc-400">Loading active instructors...</p>
          ) : instructors.length === 0 ? (
            <p className="text-xs text-zinc-400">
              No active teaching instructors found. Invite and activate instructors first.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {instructors.map((inst) => {
                const isFiltered = instructorFilter === inst.id;
                const activeCount = activeLessonCountByInstructor.get(inst.id) || 0;
                return (
                  <button
                    key={inst.id}
                    type="button"
                    onClick={() =>
                      setInstructorFilter((prev) => (prev === inst.id ? "ALL" : inst.id))
                    }
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      isFiltered
                        ? "border-white bg-white text-zinc-950"
                        : "border-zinc-800 bg-zinc-900/90 text-white hover:border-zinc-600"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate text-sm font-semibold">
                        {inst.full_name}
                      </span>
                      {inst.is_on_leave ? (
                        <span className="shrink-0 rounded-full border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                          Leave
                        </span>
                      ) : instructorFilter === "ALL" || isFiltered ? (
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                            isFiltered
                              ? "bg-zinc-950 text-white"
                              : "bg-zinc-800 text-zinc-200"
                          }`}
                        >
                          {activeCount} active
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full bg-zinc-800/80 px-2 py-0.5 text-[10px] font-medium text-zinc-400">
                          Filter
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-1 text-[11px] ${
                        isFiltered ? "text-zinc-600" : "text-zinc-400"
                      }`}
                    >
                      {formatShiftWindow(inst.shift, inst.shift_label)} ·{" "}
                      {getInstructorSkillsLabel(inst)}
                    </div>
                    {inst.is_on_leave && inst.leave_note && (
                      <div className="mt-1 truncate text-[10px] text-amber-300">
                        {inst.leave_note}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Schedule Lesson Form */}
      <Card className="border-zinc-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-zinc-950">Schedule New Lesson</CardTitle>
          <CardDescription className="text-zinc-500">
            Validates instructor shift, leave status, vehicle availability, car/scooter skill match, and overlapping bookings.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateLesson} className="max-w-4xl space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <label htmlFor="tt-learner" className="block text-sm font-medium text-zinc-800">
                  Learner *
                </label>
                <select
                  id="tt-learner"
                  value={learnerId}
                  onChange={(e) => handleLearnerChange(e.target.value)}
                  className="h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                >
                  <option value="">Select learner...</option>
                  {learners.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.full_name}
                      {l.course_name ? ` — ${l.course_name}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="tt-instructor" className="block text-sm font-medium text-zinc-800">
                  Instructor *
                </label>
                <select
                  id="tt-instructor"
                  value={instructorId}
                  onChange={(e) => handleInstructorChange(e.target.value)}
                  className="h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                >
                  <option value="">Select instructor...</option>
                  {instructors.map((i) => (
                    <option key={i.id} value={i.id} disabled={i.is_on_leave}>
                      {i.full_name} · {formatShiftWindow(i.shift, i.shift_label)} ·{" "}
                      {getInstructorSkillsLabel(i)}
                      {i.is_on_leave ? " (On Leave)" : ""}
                    </option>
                  ))}
                </select>
                {selectedInstructor && (
                  <p className="text-[11px] text-zinc-500">
                    Shift: {formatShiftWindow(selectedInstructor.shift, selectedInstructor.shift_label)} ·{" "}
                    Teaches: {getInstructorSkillsLabel(selectedInstructor)}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="tt-vehicle" className="block text-sm font-medium text-zinc-800">
                  Vehicle *
                </label>
                <select
                  id="tt-vehicle"
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                  className="h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                >
                  <option value="">Select vehicle...</option>
                  {vehicles.map((v) => {
                    const unavailable = v.status !== "AVAILABLE";
                    const incompatible = !isInstructorCompatibleWithVehicle(
                      selectedInstructor,
                      v
                    );
                    const disabled = unavailable || incompatible;
                    const suffix = unavailable
                      ? ` (${v.status})`
                      : incompatible
                        ? " (Instructor not assigned)"
                        : "";
                    return (
                      <option key={v.id} value={v.id} disabled={disabled}>
                        {v.code} — {v.model_name} [{v.vehicle_kind}]{suffix}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="sm:col-span-2">
                <LessonTimePicker
                  startTime={startTime}
                  endTime={(() => {
                    if (!startTime || !startTime.includes("T")) return "";
                    const [d, t] = startTime.split("T");
                    const [h, m] = t.split(":").map(Number);
                    const total = (h || 0) * 60 + (m || 0) + (Number(durationMins) || 45);
                    return `${d}T${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(
                      total % 60
                    ).padStart(2, "0")}`;
                  })()}
                  onChange={(nextStart, nextEnd) => {
                    setStartTime(nextStart);
                    const [, st] = nextStart.split("T");
                    const [, et] = nextEnd.split("T");
                    const [sh, sm] = st.split(":").map(Number);
                    const [eh, em] = et.split(":").map(Number);
                    const diff = Math.max(15, eh * 60 + em - (sh * 60 + sm));
                    setDurationMins(String(diff));
                  }}
                />
                {shiftWarning && (
                  <p className="mt-1.5 text-xs font-medium text-amber-700">{shiftWarning}</p>
                )}
              </div>

              <div className="space-y-1">
                <label htmlFor="tt-kind" className="block text-sm font-medium text-zinc-800">
                  Lesson Type
                </label>
                <select
                  id="tt-kind"
                  value={lessonKind}
                  onChange={(e) => setLessonKind(e.target.value as LessonKind)}
                  className="h-10 w-full rounded-md border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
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
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="tt-pickup" className="block text-sm font-medium text-zinc-800">
                  Pick-up Address (optional)
                </label>
                <input
                  id="tt-pickup"
                  type="text"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="e.g., Kothrud Depot, Pune"
                  className="h-10 w-full rounded-md border border-zinc-300 px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                />
              </div>

              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm text-zinc-800">
                  <input
                    type="checkbox"
                    checked={pickupRequired}
                    onChange={(e) => setPickupRequired(e.target.checked)}
                    className="h-4 w-4 rounded border-zinc-300 text-zinc-950 focus:ring-zinc-950"
                  />
                  Pick-up Required
                </label>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSaving || Boolean(shiftWarning)}
              className="bg-zinc-950 text-white hover:bg-zinc-800"
            >
              {isSaving ? "Scheduling..." : "Schedule Lesson"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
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

        {(dateFilter !== "" || statusFilter !== "ALL" || instructorFilter !== "ALL") && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setDateFilter("");
              setStatusFilter("ALL");
              setInstructorFilter("ALL");
            }}
            className="h-10 border-zinc-300 bg-white text-zinc-900"
          >
            Clear Filters
          </Button>
        )}
      </div>

      {/* Lessons Table */}
      <Card className="border-zinc-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-zinc-950">
            Scheduled Lessons ({lessons.length})
          </CardTitle>
          <CardDescription className="text-zinc-500">
            Reassign instructor or vehicle, or update status directly on each active lesson row.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {timetableQuery.isLoading ? (
            <p className="py-4 text-sm text-zinc-500">Loading timetable...</p>
          ) : lessons.length === 0 ? (
            <p className="py-4 text-sm text-zinc-500">
              No lessons found for the selected filter.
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
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 text-right font-medium">Update Status</th>
                  </tr>
                </thead>
                <tbody>
                  {lessons.map((lesson) => {
                    const isActive =
                      lesson.status === "SCHEDULED" || lesson.status === "IN_PROGRESS";
                    const rowBusy = updatingId === lesson.id;
                    const lessonVehicle = vehicles.find((v) => v.id === lesson.vehicle_id);
                    const lessonInstructor = instructors.find(
                      (i) => i.id === lesson.instructor_id
                    );

                    return (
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
                        <td className="py-3 pr-4">
                          {isActive ? (
                            <select
                              value={lesson.instructor_id}
                              disabled={rowBusy}
                              onChange={(e) =>
                                void handleUpdateLesson(
                                  lesson.id,
                                  { instructor_id: e.target.value },
                                  "Instructor reassigned."
                                )
                              }
                              aria-label="Reassign instructor"
                              className="h-9 max-w-[200px] rounded-md border border-zinc-300 bg-white px-2 text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none"
                            >
                              {instructors.map((inst) => {
                                const wrongSkill = !isInstructorCompatibleWithVehicle(
                                  inst,
                                  lessonVehicle
                                );
                                const isCurrent = inst.id === lesson.instructor_id;
                                return (
                                  <option
                                    key={inst.id}
                                    value={inst.id}
                                    disabled={!isCurrent && (inst.is_on_leave || wrongSkill)}
                                  >
                                    {inst.full_name}
                                    {inst.is_on_leave
                                      ? " (Leave)"
                                      : wrongSkill
                                        ? " (Mismatch)"
                                        : ""}
                                  </option>
                                );
                              })}
                            </select>
                          ) : (
                            <span className="text-zinc-700">
                              {lesson.instructor?.user?.full_name || "—"}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {isActive ? (
                            <select
                              value={lesson.vehicle_id}
                              disabled={rowBusy}
                              onChange={(e) =>
                                void handleUpdateLesson(
                                  lesson.id,
                                  { vehicle_id: e.target.value },
                                  "Vehicle reassigned."
                                )
                              }
                              aria-label="Reassign vehicle"
                              className="h-9 max-w-[170px] rounded-md border border-zinc-300 bg-white px-2 text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none"
                            >
                              {vehicles.map((veh) => {
                                const isCurrent = veh.id === lesson.vehicle_id;
                                const unavailable = veh.status !== "AVAILABLE";
                                const wrongSkill = !isInstructorCompatibleWithVehicle(
                                  lessonInstructor,
                                  veh
                                );
                                return (
                                  <option
                                    key={veh.id}
                                    value={veh.id}
                                    disabled={!isCurrent && (unavailable || wrongSkill)}
                                  >
                                    {veh.code}
                                    {unavailable
                                      ? ` (${veh.status})`
                                      : wrongSkill
                                        ? " (Mismatch)"
                                        : ""}
                                  </option>
                                );
                              })}
                            </select>
                          ) : (
                            <span className="text-zinc-700">
                              {lesson.vehicle?.code || "—"}
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-zinc-700">{lesson.lesson_kind}</td>
                        <td className="py-3 pr-4">
                          <Badge className={getLessonBadgeClass(lesson.status)}>
                            {lesson.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <select
                            value={lesson.status}
                            disabled={rowBusy}
                            onChange={(e) =>
                              void handleUpdateLesson(
                                lesson.id,
                                { status: e.target.value as LessonStatus },
                                `Lesson status updated to ${e.target.value}.`
                              )
                            }
                            aria-label="Update lesson status"
                            className="h-9 rounded-md border border-zinc-300 bg-white px-2 text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none"
                          >
                            <option value="SCHEDULED">SCHEDULED</option>
                            <option value="IN_PROGRESS">IN_PROGRESS</option>
                            <option value="COMPLETED">COMPLETED</option>
                            <option value="CANCELLED">CANCELLED</option>
                            <option value="LATE_CANCELLED">LATE_CANCELLED</option>
                            <option value="NO_SHOW">NO_SHOW</option>
                          </select>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

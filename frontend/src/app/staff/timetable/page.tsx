"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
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
  TimetableResponse,
} from "@/features/staff/types";

function getLessonBadgeClass(status: LessonStatus) {
  if (status === "COMPLETED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "IN_PROGRESS") return "border-blue-200 bg-blue-50 text-blue-700";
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

export default function StaffTimetablePage() {
  // Filters
  const [dateFilter, setDateFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Data state
  const [data, setData] = useState<TimetableResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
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

  const loadTimetable = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await fetchTimetable({
        date: dateFilter,
        status: statusFilter,
      });
      setData(response.data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load timetable."
      );
    } finally {
      setIsLoading(false);
    }
  }, [dateFilter, statusFilter]);

  useEffect(() => {
    void loadTimetable();
  }, [loadTimetable]);

  function handleLearnerChange(nextLearnerId: string) {
    setLearnerId(nextLearnerId);
    const learner = data?.options.learners.find((l) => l.id === nextLearnerId);
    if (learner) {
      setPickupRequired(learner.needs_pickup);
      setPickupAddress(learner.pickup_address || "");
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

    setIsSaving(true);
    try {
      const parsedStart = new Date(startTime);
      await createLesson({
        learner_id: learnerId,
        instructor_id: instructorId,
        vehicle_id: vehicleId,
        start_time: parsedStart.toISOString(),
        duration_mins: Number(durationMins) || 45,
        lesson_kind: lessonKind,
        pickup_required: pickupRequired,
        pickup_address: pickupAddress.trim(),
      });

      setStartTime("");
      setPickupAddress("");
      setPickupRequired(false);
      setSuccessMessage("Lesson scheduled successfully.");
      await loadTimetable();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not schedule lesson."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleStatusChange(lessonId: string, status: LessonStatus) {
    setErrorMessage("");
    setSuccessMessage("");
    setUpdatingId(lessonId);
    try {
      await updateLessonStatus(lessonId, { status });
      setSuccessMessage("Lesson status updated to " + status + ".");
      await loadTimetable();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not update lesson status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const lessons = data?.lessons || [];
  const learners = data?.options.learners || [];
  const instructors = data?.options.instructors || [];
  const vehicles = data?.options.vehicles || [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Timetable
        </h1>
        <p className="text-sm text-slate-500">
          Schedule driving lessons with conflict protection and update lesson statuses.
        </p>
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

      {/* Schedule Lesson Form */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Schedule New Lesson</CardTitle>
          <CardDescription className="text-slate-500">
            The database automatically prevents double-booking the same instructor or vehicle.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateLesson} className="max-w-3xl space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1">
                <label htmlFor="tt-learner" className="block text-sm font-medium text-slate-700">
                  Learner *
                </label>
                <select
                  id="tt-learner"
                  value={learnerId}
                  onChange={(e) => handleLearnerChange(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Select learner...</option>
                  {learners.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.full_name} ({l.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="tt-instructor" className="block text-sm font-medium text-slate-700">
                  Instructor *
                </label>
                <select
                  id="tt-instructor"
                  value={instructorId}
                  onChange={(e) => setInstructorId(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Select instructor...</option>
                  {instructors.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.full_name} ({i.shift}){i.is_on_leave ? " — On Leave" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="tt-vehicle" className="block text-sm font-medium text-slate-700">
                  Vehicle *
                </label>
                <select
                  id="tt-vehicle"
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Select vehicle...</option>
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.code} — {v.model_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="tt-start" className="block text-sm font-medium text-slate-700">
                  Start Date &amp; Time *
                </label>
                <input
                  id="tt-start"
                  type="datetime-local"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="tt-duration" className="block text-sm font-medium text-slate-700">
                  Duration (mins)
                </label>
                <input
                  id="tt-duration"
                  type="number"
                  min={15}
                  max={180}
                  value={durationMins}
                  onChange={(e) => setDurationMins(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="tt-kind" className="block text-sm font-medium text-slate-700">
                  Lesson Type
                </label>
                <select
                  id="tt-kind"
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
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="tt-pickup" className="block text-sm font-medium text-slate-700">
                  Pick-up Address (optional)
                </label>
                <input
                  id="tt-pickup"
                  type="text"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="e.g., Kothrud Depot, Pune"
                  className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm text-slate-700">
                  <input
                    type="checkbox"
                    checked={pickupRequired}
                    onChange={(e) => setPickupRequired(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  Pick-up Required
                </label>
              </div>
            </div>

            <Button
              type="submit"
              disabled={isSaving}
              className="bg-blue-600 text-white hover:bg-blue-700"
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
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter lessons by status"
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

        {(dateFilter !== "" || statusFilter !== "ALL") && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setDateFilter("");
              setStatusFilter("ALL");
            }}
            className="h-10 bg-white"
          >
            Clear Filters
          </Button>
        )}
      </div>

      {/* Lessons Table */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Scheduled Lessons</CardTitle>
          <CardDescription className="text-slate-500">
            Update lesson status directly from the dropdown on each row.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading timetable...</p>
          ) : lessons.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">
              No lessons found for the selected filter.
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
                    <th className="py-2 text-right font-medium">Update Status</th>
                  </tr>
                </thead>
                <tbody>
                  {lessons.map((lesson) => (
                    <tr key={lesson.id} className="border-b border-slate-100">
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
                        <select
                          value={lesson.status}
                          disabled={updatingId === lesson.id}
                          onChange={(e) =>
                            void handleStatusChange(
                              lesson.id,
                              e.target.value as LessonStatus
                            )
                          }
                          aria-label="Update lesson status"
                          className="h-9 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

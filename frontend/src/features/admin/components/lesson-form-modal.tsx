"use client";

import { useEffect, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  useCreateAdminLesson,
  useReassignAdminLesson,
} from "@/features/admin/hooks/use-admin-timetable";
import type {
  AdminInstructorOption,
  AdminLearnerOption,
  AdminTimetableLesson,
  AdminVehicleOption,
  LessonKind,
  LessonStatus,
} from "@/features/admin/types";

interface LessonFormModalProps {
  open: boolean;
  lesson: AdminTimetableLesson | null;
  instructors: AdminInstructorOption[];
  vehicles: AdminVehicleOption[];
  learners: AdminLearnerOption[];
  onClose: () => void;
}

function toLocalDateTimeInput(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function LessonFormModal({
  open,
  lesson,
  instructors,
  vehicles,
  learners,
  onClose,
}: LessonFormModalProps) {
  const [learnerId, setLearnerId] = useState("");
  const [instructorId, setInstructorId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [lessonKind, setLessonKind] = useState<LessonKind>("REGULAR");
  const [status, setStatus] = useState<LessonStatus>("SCHEDULED");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");

  const createMutation = useCreateAdminLesson();
  const reassignMutation = useReassignAdminLesson();

  useEffect(() => {
    if (!open) return;
    if (lesson) {
      setLearnerId(lesson.learner_id);
      setInstructorId(lesson.instructor_id);
      setVehicleId(lesson.vehicle_id);
      setLessonKind(lesson.lesson_kind);
      setStatus(lesson.status);
      setStartTime(toLocalDateTimeInput(lesson.start_time));
      setEndTime(toLocalDateTimeInput(lesson.end_time));
    } else {
      setLearnerId("");
      setInstructorId("");
      setVehicleId("");
      setLessonKind("REGULAR");
      setStatus("SCHEDULED");
      setStartTime("");
      setEndTime("");
    }
  }, [open, lesson]);

  if (!open) return null;

  const isPending = createMutation.isPending || reassignMutation.isPending;
  const activeError = lesson ? reassignMutation.error : createMutation.error;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!instructorId || !vehicleId || !startTime || !endTime) return;

    const startIso = new Date(startTime).toISOString();
    const endIso = new Date(endTime).toISOString();

    if (lesson) {
      reassignMutation.mutate(
        {
          lessonId: lesson.id,
          payload: {
            instructor_id: instructorId,
            vehicle_id: vehicleId,
            start_time: startIso,
            end_time: endIso,
            status,
          },
        },
        { onSuccess: () => onClose() }
      );
    } else {
      if (!learnerId) return;
      createMutation.mutate(
        {
          learner_id: learnerId,
          instructor_id: instructorId,
          vehicle_id: vehicleId,
          lesson_kind: lessonKind,
          start_time: startIso,
          end_time: endIso,
        },
        { onSuccess: () => onClose() }
      );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lesson ? "Reassign lesson" : "Schedule lesson"}
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {lesson ? "Reassign / Update Lesson" : "Schedule New Lesson"}
            </h2>
            <p className="text-xs text-slate-500">
              {lesson
                ? `Learner: ${lesson.learner_name}`
                : "Conflict-free check across instructors & vehicles (06:00–20:00 IST)"}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {!lesson && (
            <label className="block space-y-1 text-xs font-medium text-slate-600">
              Learner
              <select
                required
                value={learnerId}
                onChange={(e) => setLearnerId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900"
              >
                <option value="">Select learner...</option>
                {learners.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.full_name} {l.phone ? `(${l.phone})` : ""}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="block space-y-1 text-xs font-medium text-slate-600">
            Instructor
            <select
              required
              value={instructorId}
              onChange={(e) => setInstructorId(e.target.value)}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900"
            >
              <option value="">Select instructor...</option>
              {instructors.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.full_name} ({i.shift}){i.is_on_leave ? " — ON LEAVE" : ""}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs font-medium text-slate-600">
            Vehicle
            <select
              required
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900"
            >
              <option value="">Select vehicle...</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.code} — {v.model_name} ({v.status})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Start Time
              <input
                required
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600">
              End Time
              <input
                required
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
              />
            </label>
          </div>

          {!lesson ? (
            <label className="block space-y-1 text-xs font-medium text-slate-600">
              Lesson Type
              <select
                value={lessonKind}
                onChange={(e) => setLessonKind(e.target.value as LessonKind)}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900"
              >
                <option value="REGULAR">Regular</option>
                <option value="TRIAL">Trial</option>
                <option value="EXTRA">Extra</option>
                <option value="REFRESHER">Refresher</option>
                <option value="SIMULATOR">Simulator</option>
                <option value="THEORY">Theory</option>
                <option value="RTO_TEST">RTO Test</option>
              </select>
            </label>
          ) : (
            <label className="block space-y-1 text-xs font-medium text-slate-600">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as LessonStatus)}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900"
              >
                <option value="SCHEDULED">SCHEDULED</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="CANCELLED">CANCELLED</option>
                <option value="LATE_CANCELLED">LATE_CANCELLED</option>
                <option value="NO_SHOW">NO_SHOW</option>
              </select>
            </label>
          )}

          {activeError && (
            <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {activeError instanceof Error ? activeError.message : "Could not save lesson."}
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {isPending ? "Saving..." : lesson ? "Save Changes" : "Schedule Lesson"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

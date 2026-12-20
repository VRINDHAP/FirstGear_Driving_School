"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, CalendarDays, Loader2, RotateCcw, XCircle } from "lucide-react";
import { useLearnerLessons } from "@/features/learner/hooks/use-learner-lessons";
import { useRescheduleLesson, useCancelLesson } from "@/features/learner/hooks/use-learner-booking";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  LoadingCards,
  EmptyCard,
  ErrorCard,
  InlineWarning,
  InlineError,
  InlineSuccess,
} from "@/features/learner/components/state-views";
import type { LearnerLesson } from "@/features/learner/types";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toIstDateValue(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

function toIstTimeValue(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "09:00";
  return new Date(d.getTime() + IST_OFFSET_MS).toISOString().slice(11, 16);
}

function shiftLabel(shift?: string): string {
  if (shift === "MORNING") return "Morning (6:00 AM – 1:00 PM IST)";
  if (shift === "EVENING") return "Evening (1:00 PM – 8:00 PM IST)";
  return "Full Day (6:00 AM – 8:00 PM IST)";
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

function statusBadgeClass(status: string) {
  if (status === "COMPLETED") return "bg-emerald-50 text-emerald-700";
  if (status === "LATE_CANCELLED") return "bg-amber-50 text-amber-700";
  if (status === "CANCELLED" || status === "NO_SHOW") return "bg-red-50 text-red-700";
  if (status === "IN_PROGRESS") return "bg-zinc-900 text-white";
  return "bg-zinc-100 text-zinc-700";
}

function isUpcoming(startTime: string) {
  return new Date(startTime) > new Date();
}

function isWithin3Hours(startTime: string) {
  return new Date(startTime).getTime() - Date.now() < 3 * 60 * 60 * 1000;
}

export default function LearnerSchedulePage() {
  const { data: lessons, isLoading, isError, refetch } = useLearnerLessons();
  const rescheduleLesson = useRescheduleLesson();
  const cancelLesson = useCancelLesson();

  const [rescheduleModal, setRescheduleModal] = useState<{
    lesson: LearnerLesson;
    newDate: string;
    newTime: string;
  } | null>(null);
  const [rescheduleLocalError, setRescheduleLocalError] = useState<string | null>(null);
  const [cancelModal, setCancelModal] = useState<LearnerLesson | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMsg) return;
    const t = setTimeout(() => setToastMsg(null), 4000);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const upcomingLessons =
    lessons?.filter((l) => l.status === "SCHEDULED" && isUpcoming(l.start_time)) || [];
  const pastLessons =
    lessons?.filter((l) => !isUpcoming(l.start_time) || l.status !== "SCHEDULED") || [];

  const handleRescheduleOpen = (lesson: LearnerLesson) => {
    rescheduleLesson.reset();
    setRescheduleLocalError(null);
    setRescheduleModal({
      lesson,
      newDate: toIstDateValue(lesson.start_time),
      newTime: toIstTimeValue(lesson.start_time),
    });
  };

  const handleRescheduleClose = () => {
    rescheduleLesson.reset();
    setRescheduleLocalError(null);
    setRescheduleModal(null);
  };

  const handleReschedule = async () => {
    if (!rescheduleModal) return;
    setRescheduleLocalError(null);
    rescheduleLesson.reset();

    if (!rescheduleModal.newDate || !rescheduleModal.newTime) {
      setRescheduleLocalError("Please select both a date and a time.");
      return;
    }

    // Build explicit IST timestamp (+05:30) so UTC servers never shift the time by 5h 30m.
    const startTimeIso = `${rescheduleModal.newDate}T${rescheduleModal.newTime}:00+05:30`;
    const candidate = new Date(startTimeIso);
    if (Number.isNaN(candidate.getTime()) || candidate.getTime() <= Date.now()) {
      setRescheduleLocalError("Please select a future date and time.");
      return;
    }

    const [hh, mm] = rescheduleModal.newTime.split(":").map(Number);
    const startMin = hh * 60 + mm;
    const endMin = startMin + Number(rescheduleModal.lesson.duration_mins || 45);
    if (startMin < 6 * 60 || endMin > 20 * 60) {
      setRescheduleLocalError("Lessons must start and end between 6:00 AM and 8:00 PM IST.");
      return;
    }

    try {
      await rescheduleLesson.mutateAsync({
        id: rescheduleModal.lesson.id,
        start_time: candidate.toISOString(),
        duration_mins: rescheduleModal.lesson.duration_mins,
      });
      setRescheduleModal(null);
      setToastMsg("Lesson rescheduled successfully!");
    } catch {
      // Exact backend message is displayed via rescheduleLesson.error.message below.
    }
  };

  const handleCancelOpen = (lesson: LearnerLesson) => {
    cancelLesson.reset();
    setCancelModal(lesson);
    setCancelReason("");
  };

  const handleCancel = async () => {
    if (!cancelModal) return;
    try {
      const res = await cancelLesson.mutateAsync({
        id: cancelModal.id,
        reason: cancelReason || undefined,
      });
      setCancelModal(null);
      setToastMsg(res?.message || "Lesson cancelled successfully.");
    } catch {
      // Exact backend message is displayed via cancelLesson.error.message below.
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-950">My Schedule</h1>
            <p className="text-sm text-zinc-500">View your upcoming and completed driving lessons.</p>
          </div>
          <Link
            href="/learner/booking"
            prefetch={true}
            className="inline-flex items-center justify-center rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
          >
            Book Lesson
          </Link>
        </div>
        <LoadingCards count={3} height="h-32" />
      </div>
    );
  }

  if (isError) {
    return <ErrorCard message="Could not load your lessons." onRetry={() => refetch()} />;
  }

  const rescheduleBlockedWithin3h =
    rescheduleModal !== null && isWithin3Hours(rescheduleModal.lesson.start_time);
  const rescheduleErrorText =
    rescheduleLocalError ??
    (rescheduleLesson.isError
      ? rescheduleLesson.error instanceof Error
        ? rescheduleLesson.error.message
        : "Could not reschedule this lesson. Please pick another time."
      : null);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">My Schedule</h1>
          <p className="text-sm text-zinc-500">
            View, reschedule, or cancel your driving lessons (IST timings).
          </p>
        </div>
        <Link
          href="/learner/booking"
          prefetch={true}
          className="fg-press inline-flex items-center justify-center rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          <CalendarDays className="mr-2 h-4 w-4" />
          Book Lesson
        </Link>
      </div>

      {(!lessons || lessons.length === 0) && (
        <EmptyCard
          message="You don't have any lessons booked yet."
          hint="Book your first driving lesson."
        >
          <Link
            href="/learner/booking"
            prefetch={true}
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-zinc-950 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
          >
            Book Lesson
          </Link>
        </EmptyCard>
      )}

      {/* Upcoming Lessons */}
      {upcomingLessons.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-600">
            Upcoming Lessons ({upcomingLessons.length})
          </h2>
          <div className="space-y-3">
            {upcomingLessons.map((lesson) => (
              <LessonCard
                key={lesson.id}
                lesson={lesson}
                onReschedule={handleRescheduleOpen}
                onCancel={handleCancelOpen}
                rescheduleLoading={rescheduleLesson.isPending}
                cancelLoading={cancelLesson.isPending}
              />
            ))}
          </div>
        </section>
      )}

      {/* Past Lessons */}
      {pastLessons.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-600">
            Past &amp; Cancelled Lessons ({pastLessons.length})
          </h2>
          <div className="space-y-3">
            {pastLessons.map((lesson) => (
              <LessonCard key={lesson.id} lesson={lesson} />
            ))}
          </div>
        </section>
      )}

      {/* Reschedule Modal */}
      {rescheduleModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Reschedule Lesson"
        >
          <Card className="w-full max-w-md border-zinc-200 bg-white shadow-xl">
            <CardHeader>
              <CardTitle className="text-zinc-950">Reschedule Lesson</CardTitle>
              <CardDescription>
                Current slot: <strong>{formatDateTime(rescheduleModal.lesson.start_time)} IST</strong>{" "}
                ({rescheduleModal.lesson.duration_mins} mins)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-600">
                <p>
                  Instructor:{" "}
                  <strong className="text-zinc-950">
                    {rescheduleModal.lesson.instructors?.users?.full_name || "Assigned Instructor"}
                  </strong>
                </p>
                <p className="mt-0.5">
                  Shift window:{" "}
                  <strong className="text-zinc-950">
                    {shiftLabel(rescheduleModal.lesson.instructors?.shift)}
                  </strong>
                </p>
              </div>

              {rescheduleBlockedWithin3h && (
                <InlineWarning
                  message={
                    <span>
                      <strong>Cannot reschedule within 3 hours:</strong> This lesson starts in less
                      than 3 hours. Contact the FirstGear desk for urgent changes, or cancel it.
                    </span>
                  }
                />
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Date</label>
                  <input
                    type="date"
                    value={rescheduleModal.newDate}
                    onChange={(e) => {
                      setRescheduleLocalError(null);
                      rescheduleLesson.reset();
                      setRescheduleModal({ ...rescheduleModal, newDate: e.target.value });
                    }}
                    min={toIstDateValue(new Date())}
                    className="mt-1 h-10 w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                    disabled={rescheduleLesson.isPending || rescheduleBlockedWithin3h}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700">Time (IST)</label>
                  <input
                    type="time"
                    value={rescheduleModal.newTime}
                    onChange={(e) => {
                      setRescheduleLocalError(null);
                      rescheduleLesson.reset();
                      setRescheduleModal({ ...rescheduleModal, newTime: e.target.value });
                    }}
                    min="06:00"
                    max="19:15"
                    step={900}
                    className="mt-1 h-10 w-full rounded-lg border border-zinc-300 px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                    disabled={rescheduleLesson.isPending || rescheduleBlockedWithin3h}
                  />
                </div>
              </div>

              {rescheduleErrorText && <InlineError message={rescheduleErrorText} />}

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={handleRescheduleClose}
                  disabled={rescheduleLesson.isPending}
                >
                  Close
                </Button>
                <Button
                  className="flex-1 bg-zinc-950 text-white hover:bg-zinc-800"
                  onClick={handleReschedule}
                  disabled={rescheduleLesson.isPending || rescheduleBlockedWithin3h}
                >
                  {rescheduleLesson.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Rescheduling...
                    </>
                  ) : (
                    "Confirm Reschedule"
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Cancel Modal */}
      {cancelModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Cancel Lesson"
        >
          <Card className="w-full max-w-md border-zinc-200 bg-white shadow-xl">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-600">
                <AlertCircle className="h-5 w-5" />
                Cancel Lesson
              </CardTitle>
              <CardDescription>Are you sure you want to cancel this lesson?</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4">
                <p className="font-semibold text-zinc-950">
                  {formatDateTime(cancelModal.start_time)} IST
                </p>
                <p className="text-sm text-zinc-500">
                  {cancelModal.duration_mins} mins · {cancelModal.lesson_kind}
                </p>
              </div>

              {isUpcoming(cancelModal.start_time) && isWithin3Hours(cancelModal.start_time) && (
                <InlineWarning
                  message={
                    <span>
                      <strong>Late Cancellation Warning:</strong> Cancelling within 3 hours of the
                      lesson start time will count as 1 lesson from your unlocked quota.
                    </span>
                  }
                />
              )}

              <div>
                <label className="block text-xs font-semibold text-zinc-700">
                  Reason (optional)
                </label>
                <textarea
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g., Feeling unwell, emergency, etc."
                  className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
                  disabled={cancelLesson.isPending}
                />
              </div>

              {cancelLesson.isError && (
                <InlineError
                  message={
                    cancelLesson.error instanceof Error
                      ? cancelLesson.error.message
                      : "Cancellation failed. Please try again."
                  }
                />
              )}

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    cancelLesson.reset();
                    setCancelModal(null);
                  }}
                  disabled={cancelLesson.isPending}
                >
                  Keep Lesson
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={handleCancel}
                  disabled={cancelLesson.isPending}
                >
                  {cancelLesson.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Cancelling...
                    </>
                  ) : (
                    "Yes, Cancel Lesson"
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-4 right-4 z-50">
          <InlineSuccess message={toastMsg} />
        </div>
      )}
    </div>
  );
}

interface LessonCardProps {
  lesson: LearnerLesson;
  onReschedule?: (lesson: LearnerLesson) => void;
  onCancel?: (lesson: LearnerLesson) => void;
  rescheduleLoading?: boolean;
  cancelLoading?: boolean;
}

function LessonCard({
  lesson,
  onReschedule,
  onCancel,
  rescheduleLoading,
  cancelLoading,
}: LessonCardProps) {
  const upcoming = isUpcoming(lesson.start_time);
  const within3h = upcoming && isWithin3Hours(lesson.start_time);

  return (
    <Card className={within3h ? "border-amber-300 bg-white shadow-sm" : "border-zinc-300/90 bg-white shadow-sm"}>
      <CardContent className="p-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold text-zinc-950">
                {formatDateTime(lesson.start_time)} IST
              </span>
              <Badge className={statusBadgeClass(lesson.status)}>{lesson.status}</Badge>
              {lesson.is_extra_lesson && (
                <Badge variant="secondary" className="border-amber-200 bg-amber-50 text-amber-700">
                  EXTRA
                </Badge>
              )}
              {within3h && (
                <Badge variant="secondary" className="border-amber-200 bg-amber-50 text-amber-700">
                  <AlertCircle className="mr-1 h-3 w-3" />
                  Within 3h
                </Badge>
              )}
            </div>

            <p className="text-xs text-zinc-500">
              {lesson.duration_mins} mins · {lesson.lesson_kind}
              {lesson.instructors?.users?.full_name && (
                <> · Instructor: {lesson.instructors.users.full_name}</>
              )}
              {lesson.vehicles && (
                <>
                  {" "}
                  · {lesson.vehicles.model_name} ({lesson.vehicles.registration_no})
                </>
              )}
            </p>

            {lesson.pickup_required && lesson.pickup_address && (
              <p className="text-xs text-zinc-500">Pickup: {lesson.pickup_address}</p>
            )}
          </div>

          {(onReschedule || onCancel) && upcoming && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onReschedule?.(lesson)}
                disabled={rescheduleLoading}
                className="min-w-[115px]"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Reschedule
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => onCancel?.(lesson)}
                disabled={cancelLoading}
                className="min-w-[100px]"
              >
                <XCircle className="mr-1.5 h-3.5 w-3.5" />
                Cancel
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

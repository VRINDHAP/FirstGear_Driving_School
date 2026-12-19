"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, User, Car, Truck, AlertCircle, XCircle, CheckCircle, Loader2, RotateCcw } from "lucide-react";
import { useLearnerLessons } from "@/features/learner/hooks/use-learner-lessons";
import { useRescheduleLesson, useCancelLesson } from "@/features/learner/hooks/use-learner-booking";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatINR } from "@/lib/utils";
import { LoadingCards, EmptyCard, ErrorCard, InlineWarning, InlineError, InlineSuccess } from "@/features/learner/components/state-views";
import type { LearnerLesson } from "@/features/learner/types";

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "2-digit",
    month: "short",
  });
}

function statusBadgeClass(status: string) {
  if (status === "COMPLETED") return "bg-emerald-50 text-emerald-700";
  if (status === "LATE_CANCELLED") return "bg-amber-50 text-amber-700";
  if (status === "CANCELLED" || status === "NO_SHOW") return "bg-red-50 text-red-700";
  if (status === "IN_PROGRESS") return "bg-blue-50 text-blue-700";
  return "bg-slate-100 text-slate-700";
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

  const [rescheduleModal, setRescheduleModal] = useState<{ lesson: LearnerLesson; newDate: string; newTime: string } | null>(null);
  const [cancelModal, setCancelModal] = useState<LearnerLesson | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const upcomingLessons = lessons?.filter((l) => l.status === "SCHEDULED" && isUpcoming(l.start_time)) || [];
  const pastLessons = lessons?.filter((l) => !isUpcoming(l.start_time) || l.status !== "SCHEDULED") || [];

  const handleRescheduleOpen = (lesson: LearnerLesson) => {
    const date = new Date(lesson.start_time);
    setRescheduleModal({
      lesson,
      newDate: date.toISOString().split("T")[0],
      newTime: date.toTimeString().slice(0, 5),
    });
  };

  const handleReschedule = async () => {
    if (!rescheduleModal) return;
    const startTime = `${rescheduleModal.newDate}T${rescheduleModal.newTime}:00`;
    try {
      await rescheduleLesson.mutateAsync({
        id: rescheduleModal.lesson.id,
        start_time: startTime,
        duration_mins: rescheduleModal.lesson.duration_mins,
      });
      setRescheduleModal(null);
    } catch (err) {
      console.error("Reschedule failed:", err);
    }
  };

  const handleCancelOpen = (lesson: LearnerLesson) => {
    setCancelModal(lesson);
    setCancelReason("");
  };

  const handleCancel = async () => {
    if (!cancelModal) return;
    try {
      await cancelLesson.mutateAsync({
        id: cancelModal.id,
        reason: cancelReason || undefined,
      });
      setCancelModal(null);
    } catch (err) {
      console.error("Cancel failed:", err);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My Schedule</h1>
            <p className="text-sm text-slate-500">View your upcoming and completed driving lessons.</p>
          </div>
          <Link href="/learner/booking" prefetch={true} className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            Book Lesson
          </Link>
        </div>
        <LoadingCards count={3} height="h-32" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorCard message="Could not load your lessons." onRetry={() => refetch()} />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My Schedule</h1>
          <p className="text-sm text-slate-500">View your upcoming and completed driving lessons.</p>
        </div>
        <Link href="/learner/booking" prefetch={true} className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          <CalendarDays className="mr-2 h-4 w-4" />
          Book Lesson
        </Link>
      </div>

      {(!lessons || lessons.length === 0) && (
        <EmptyCard message="You don&apos;t have any lessons booked yet." hint="Book your first driving lesson.">
          <Link href="/learner/booking" prefetch={true} className="mt-4 inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
            Book Lesson
          </Link>
        </EmptyCard>
      )}

      {/* Upcoming Lessons */}
      {upcomingLessons.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Upcoming Lessons</h2>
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
        <section className="space-y-4">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">Past Lessons</h2>
          <div className="space-y-3">
            {pastLessons.map((lesson) => (
              <LessonCard key={lesson.id} lesson={lesson} />
            ))}
          </div>
        </section>
      )}

      {/* Reschedule Modal */}
      {rescheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Reschedule Lesson</CardTitle>
              <CardDescription>Select a new date and time for your lesson.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-slate-700">Date</label>
                  <input
                    type="date"
                    value={rescheduleModal.newDate}
                    onChange={(e) => setRescheduleModal({ ...rescheduleModal, newDate: e.target.value })}
                    min={new Date().toISOString().split("T")[0]}
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    disabled={rescheduleLesson.isPending}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700">Time</label>
                  <input
                    type="time"
                    value={rescheduleModal.newTime}
                    onChange={(e) => setRescheduleModal({ ...rescheduleModal, newTime: e.target.value })}
                    min="06:00"
                    max="19:15"
                    step={900}
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    disabled={rescheduleLesson.isPending}
                  />
                </div>
              </div>

              {rescheduleLesson.isError && <InlineError message="Reschedule failed. Please try again." />}

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setRescheduleModal(null)} disabled={rescheduleLesson.isPending}>
                  Cancel
                </Button>
                <Button className="flex-1" onClick={handleReschedule} disabled={rescheduleLesson.isPending}>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <Card className="w-full max-w-md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-600">
                <AlertCircle className="h-5 w-5" />
                Cancel Lesson
              </CardTitle>
              <CardDescription>Are you sure you want to cancel this lesson?</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-4 rounded-lg border border-slate-200 bg-slate-50">
                <p className="font-medium text-slate-900">{formatDateTime(cancelModal.start_time)}</p>
                <p className="text-sm text-slate-500">{cancelModal.duration_mins} mins · {cancelModal.lesson_kind}</p>
              </div>

              {/* 3-hour warning */}
              {isUpcoming(cancelModal.start_time) && isWithin3Hours(cancelModal.start_time) && (
                <InlineWarning
                  message={
                    <span>
                      <strong>Late Cancellation Warning:</strong> Cancelling within 3 hours of the lesson start time
                      will count as 1 lesson from your quota (marked as LATE_CANCELLED).
                    </span>
                  }
                />
              )}

              <div>
                <label className="block text-sm font-medium text-slate-700">Reason (optional)</label>
                <textarea
                  rows={3}
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g., Feeling unwell, emergency, etc."
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  disabled={cancelLesson.isPending}
                />
              </div>

              {cancelLesson.isError && <InlineError message="Cancellation failed. Please try again." />}

              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setCancelModal(null)} disabled={cancelLesson.isPending}>
                  Keep Lesson
                </Button>
                <Button variant="destructive" className="flex-1" onClick={handleCancel} disabled={cancelLesson.isPending}>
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

      {/* Success Toasts */}
      {rescheduleLesson.isSuccess && (
        <div className="fixed bottom-4 right-4 z-50 animate-slide-up">
          <InlineSuccess message="Lesson rescheduled successfully!" />
        </div>
      )}

      {cancelLesson.isSuccess && (
        <div className="fixed bottom-4 right-4 z-50 animate-slide-up">
          <InlineSuccess message={cancelLesson.data?.message || "Lesson cancelled successfully."} />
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

function LessonCard({ lesson, onReschedule, onCancel, rescheduleLoading, cancelLoading }: LessonCardProps) {
  const upcoming = isUpcoming(lesson.start_time);
  const within3h = upcoming && isWithin3Hours(lesson.start_time);

  return (
    <Card className={within3h ? "border-amber-200" : ""}>
      <CardContent className="p-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">{formatDateTime(lesson.start_time)}</span>
              <Badge className={statusBadgeClass(lesson.status)}>{lesson.status}</Badge>
              {lesson.is_extra_lesson && (
                <Badge variant="secondary" className="bg-amber-50 text-amber-700 border-amber-200">
                  EXTRA_LESSON
                </Badge>
              )}
              {within3h && (
                <Badge variant="secondary" className="bg-amber-50 text-amber-700 border-amber-200">
                  <AlertCircle className="mr-1 h-3 w-3" />
                  Within 3h
                </Badge>
              )}
            </div>

            <p className="text-xs text-slate-500">
              {lesson.duration_mins} mins · {lesson.lesson_kind}
              {lesson.instructors?.users?.full_name && (
                <> · Instructor: {lesson.instructors.users.full_name}</>
              )}
              {lesson.vehicles && (
                <> · {lesson.vehicles.model_name} ({lesson.vehicles.registration_no})</>
              )}
            </p>

            {lesson.pickup_required && lesson.pickup_address && (
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <span className="h-3 w-3" />
                Pickup: {lesson.pickup_address}
              </p>
            )}
          </div>

          {(onReschedule || onCancel) && upcoming && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onReschedule?.(lesson)}
                disabled={rescheduleLoading}
                className="min-w-[120px]"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                Reschedule
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => onCancel?.(lesson)}
                disabled={cancelLoading}
                className="min-w-[120px]"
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
"use client";

import Link from "next/link";
import { useLearnerLessons } from "@/features/learner/hooks/use-learner-lessons";

function statusBadgeClass(status: string) {
  if (status === "COMPLETED") return "bg-emerald-50 text-emerald-700";
  if (status === "LATE_CANCELLED") return "bg-amber-50 text-amber-700";
  if (status === "CANCELLED" || status === "NO_SHOW") {
    return "bg-red-50 text-red-700";
  }
  return "bg-slate-100 text-slate-700";
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function LearnerSchedulePage() {
  const { data: lessons, isLoading, isError, refetch } = useLearnerLessons();

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
        <div className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <p className="font-medium">Could not load your lessons.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-2 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            My Schedule
          </h1>
          <p className="text-sm text-slate-500">
            View your upcoming and completed driving lessons.
          </p>
        </div>
        <Link
          href="/learner/booking"
          className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Book Lesson
        </Link>
      </div>

      {!lessons || lessons.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">
            You don&apos;t have any lessons booked yet.
          </p>
          <Link
            href="/learner/booking"
            className="mt-4 inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            Book Lesson
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {lessons.map((lesson) => (
            <div
              key={lesson.id}
              className="flex flex-col justify-between gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {formatDateTime(lesson.start_time)}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(
                      lesson.status
                    )}`}
                  >
                    {lesson.status}
                  </span>
                  {lesson.is_extra_lesson && (
                    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                      EXTRA_LESSON
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-500">
                  {lesson.duration_mins} mins · {lesson.lesson_kind}
                  {lesson.instructors?.users?.full_name
                    ? ` · Instructor: ${lesson.instructors.users.full_name}`
                    : ""}
                  {lesson.vehicles
                    ? ` · Vehicle: ${lesson.vehicles.model_name} (${lesson.vehicles.registration_no})`
                    : ""}
                </p>

                {lesson.pickup_required && lesson.pickup_address && (
                  <p className="text-xs text-slate-500">
                    Pickup: {lesson.pickup_address}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

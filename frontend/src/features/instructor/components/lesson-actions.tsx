"use client";

import Link from "next/link";
import { ClipboardCheck, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/features/instructor/components/state-views";
import { useStartLesson } from "@/features/instructor/hooks/use-instructor-timetable";
import type { InstructorLessonItem } from "@/features/instructor/types";

/**
 * Action area of a lesson card. What is shown follows the lesson lifecycle:
 *   SCHEDULED  → [Start Lesson] (disabled with a reason until the 15-min window opens)
 *   IN_PROGRESS→ [Log Progress Notes]
 *   COMPLETED  → nothing (read only)
 * The rules come from the server (`can_start`, `can_log_notes`), so the UI cannot drift from the API.
 */
export function LessonActions({ lesson }: { lesson: InstructorLessonItem }) {
  const startLesson = useStartLesson();

  if (lesson.status === "COMPLETED") {
    return <p className="text-sm font-medium text-emerald-700">Lesson completed and notes saved.</p>;
  }

  const notesLink = (
    <Link
      href={`/instructor/progress-notes?lessonId=${lesson.id}`}
      className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
    >
      <ClipboardCheck className="h-4 w-4" />
      Log Progress Notes
    </Link>
  );

  if (lesson.status === "IN_PROGRESS") return notesLink;

  if (lesson.status === "SCHEDULED") {
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            disabled={!lesson.can_start || startLesson.isPending}
            onClick={() => startLesson.mutate(lesson.id)}
            className="min-h-11 gap-2 bg-blue-600 text-white hover:bg-blue-700"
          >
            <Play className="h-4 w-4" />
            {startLesson.isPending ? "Starting..." : "Start Lesson"}
          </Button>
          {/* Time already passed (instructor forgot to tap Start): allow notes directly. */}
          {!lesson.can_start && lesson.can_log_notes && (
            <Link
              href={`/instructor/progress-notes?lessonId=${lesson.id}`}
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-900 hover:bg-slate-50"
            >
              Log Notes
            </Link>
          )}
        </div>
        {!lesson.can_start && lesson.start_blocked_reason && (
          <p className="text-sm text-slate-600">{lesson.start_blocked_reason}</p>
        )}
        {startLesson.isError && <InlineError message={startLesson.error.message} />}
      </div>
    );
  }

  return null;
}

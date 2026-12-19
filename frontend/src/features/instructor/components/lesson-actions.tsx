"use client";

import Link from "next/link";
import { ClipboardCheck, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InlineError } from "@/features/instructor/components/state-views";
import { useStartLesson } from "@/features/instructor/hooks/use-instructor-timetable";
import type { InstructorLessonItem } from "@/features/instructor/types";

export function LessonActions({ lesson }: { lesson: InstructorLessonItem }) {
  const startLesson = useStartLesson();

  if (lesson.status === "COMPLETED") {
    return (
      <p className="text-sm font-medium text-zinc-700">
        Lesson completed and notes saved.
      </p>
    );
  }

  const notesLink = (
    <Link
      href={`/instructor/progress-notes?lessonId=${lesson.id}`}
      className="fg-press inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 text-sm font-medium text-white transition-colors duration-150 hover:bg-zinc-800"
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
            className="fg-press min-h-11 gap-2 rounded-lg bg-zinc-950 text-white hover:bg-zinc-800 disabled:bg-zinc-200 disabled:text-zinc-500"
          >
            <Play className="h-4 w-4" />
            {startLesson.isPending ? "Starting..." : "Start Lesson"}
          </Button>
          {!lesson.can_start && lesson.can_log_notes && (
            <Link
              href={`/instructor/progress-notes?lessonId=${lesson.id}`}
              className="fg-press inline-flex min-h-11 items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-900 transition-colors duration-150 hover:bg-zinc-100"
            >
              Log Notes
            </Link>
          )}
        </div>
        {!lesson.can_start && lesson.start_blocked_reason && (
          <p className="text-xs font-medium text-zinc-500">{lesson.start_blocked_reason}</p>
        )}
        {startLesson.isError && <InlineError message={startLesson.error.message} />}
      </div>
    );
  }

  return null;
}

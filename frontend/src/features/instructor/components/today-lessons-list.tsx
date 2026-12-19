"use client";

import Link from "next/link";
import { Car, Clock, MapPin, Phone, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LessonStatusBadge } from "@/features/instructor/components/status-badge";
import { useStartLesson } from "@/features/instructor/hooks/use-instructor-timetable";
import type { InstructorLessonItem } from "@/features/instructor/types";

function formatISTTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

export function TodayLessonsList({ lessons }: { lessons: InstructorLessonItem[] }) {
  const startLesson = useStartLesson();

  return (
    <Card className="border-slate-200 bg-white shadow-sm">
      <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-base font-semibold text-slate-900">
            Today&apos;s Assigned Lessons
          </CardTitle>
          <CardDescription className="text-sm text-slate-500">
            Pick-up details, assigned vehicle, and quick lesson check-in.
          </CardDescription>
        </div>
        <Link href="/instructor/timetable" className="text-sm font-medium text-blue-600 hover:underline">
          View full timetable
        </Link>
      </CardHeader>

      <CardContent>
        {lessons.length === 0 ? (
          <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
            <p className="text-sm text-slate-600">No lessons scheduled for today.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {lessons.map((lesson) => (
              <div
                key={lesson.id}
                className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {lesson.learner_name}
                    </span>
                    <LessonStatusBadge status={lesson.status} />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-4 w-4 text-slate-400" />
                      {formatISTTime(lesson.start_time)} – {formatISTTime(lesson.end_time)} ({lesson.duration_mins}m)
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Car className="h-4 w-4 text-slate-400" />
                      {lesson.vehicle_code} ({lesson.vehicle_reg_no})
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Phone className="h-4 w-4 text-slate-400" />
                      {lesson.learner_phone}
                    </span>
                  </div>

                  {lesson.pickup_required && lesson.pickup_address && (
                    <p className="inline-flex items-start gap-1 text-xs text-slate-600">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      <span>Pick-up: {lesson.pickup_address}</span>
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {lesson.status === "SCHEDULED" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={startLesson.isPending}
                      onClick={() => startLesson.mutate(lesson.id)}
                      className="min-h-10 gap-1.5"
                    >
                      <Play className="h-4 w-4" />
                      Start Lesson
                    </Button>
                  )}
                  {lesson.status === "IN_PROGRESS" && (
                    <Link
                      href={`/instructor/progress-notes?lessonId=${lesson.id}`}
                      className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-900 hover:bg-slate-50"
                    >
                      Log Progress
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

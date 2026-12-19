import type { ReactNode } from "react";
import { Car, MapPin, Phone } from "lucide-react";
import { LessonStatusBadge } from "@/features/instructor/components/status-badge";
import type { InstructorLessonItem } from "@/features/instructor/types";
import { formatIstTime, lessonKindLabel } from "@/features/instructor/utils";
import { cn } from "@/lib/utils";
import type { LessonStatus } from "@/types/shared";

/** Left accent stripe colour per status — readable at a glance from across a car seat. */
const ACCENT: Record<LessonStatus, string> = {
  SCHEDULED: "border-l-slate-400",
  IN_PROGRESS: "border-l-amber-500",
  COMPLETED: "border-l-emerald-500",
  CANCELLED: "border-l-slate-300",
  LATE_CANCELLED: "border-l-amber-500",
  NO_SHOW: "border-l-red-500",
};

/**
 * The one card used to show a lesson everywhere in the instructor portal.
 * Big time first (most important), then learner, vehicle and pickup details.
 * `children` is the action area (Start / Log notes buttons).
 */
export function LessonCard({
  lesson,
  highlight = false,
  children,
}: {
  lesson: InstructorLessonItem;
  /** Marks the "Up next" lesson with a blue ring. */
  highlight?: boolean;
  children?: ReactNode;
}) {
  return (
    <article
      className={cn(
        "rounded-lg border border-l-4 border-slate-200 bg-white p-4 shadow-sm sm:p-5",
        ACCENT[lesson.status],
        highlight && "ring-2 ring-blue-600"
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          {highlight && (
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-blue-600">Up next</p>
          )}
          <p className="text-xl font-bold tabular-nums text-slate-900">
            {formatIstTime(lesson.start_time)} – {formatIstTime(lesson.end_time)}
          </p>
          <p className="text-xs text-slate-500">
            {lessonKindLabel(lesson.lesson_kind)} · {lesson.duration_mins} min
          </p>
        </div>
        <LessonStatusBadge status={lesson.status} />
      </div>

      <p className="mt-3 text-lg font-semibold text-slate-900">{lesson.learner_name}</p>

      <div className="mt-2 space-y-1.5 text-sm text-slate-700">
        <p className="flex items-center gap-2">
          <Car className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="font-medium">{lesson.vehicle_code}</span>
          <span className="text-slate-500">({lesson.vehicle_reg_no})</span>
        </p>
        {lesson.learner_phone && (
          <p className="flex items-center gap-2">
            <Phone className="h-4 w-4 shrink-0 text-slate-500" />
            <a href={`tel:${lesson.learner_phone}`} className="tabular-nums text-blue-600 hover:underline">
              {lesson.learner_phone}
            </a>
          </p>
        )}
        {lesson.pickup_required && (
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <span className="font-medium text-amber-700">Pick-up: </span>
              {lesson.pickup_address || "Address not provided — call the learner"}
            </span>
          </p>
        )}
      </div>

      {children && <div className="mt-4 border-t border-slate-200 pt-3">{children}</div>}
    </article>
  );
}

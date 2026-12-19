import type { ReactNode } from "react";
import { Car, MapPin, Phone } from "lucide-react";
import {
  CardDotPattern,
  CheckSealSvg,
  RouteMapSvg,
  SteeringWheelSvg,
} from "@/features/instructor/components/card-svgs";
import { LessonStatusBadge } from "@/features/instructor/components/status-badge";
import type { InstructorLessonItem } from "@/features/instructor/types";
import { formatIstTime, lessonKindLabel } from "@/features/instructor/utils";
import { cn } from "@/lib/utils";

/**
 * Monochrome lesson card with subtle architectural SVG artwork.
 * When `highlight` is true ("Up next"), the header band flips to crisp black/white
 * so the instructor can spot the next lesson instantly.
 */
export function LessonCard({
  lesson,
  highlight = false,
  children,
}: {
  lesson: InstructorLessonItem;
  highlight?: boolean;
  children?: ReactNode;
}) {
  const isCompleted = lesson.status === "COMPLETED";

  return (
    <article
      className={cn(
        "fg-card relative overflow-hidden rounded-xl border bg-white shadow-sm",
        highlight ? "border-zinc-950 ring-1 ring-zinc-950" : "border-zinc-200"
      )}
    >
      {/* Top band: inverted black for "Up next", crisp white/zinc otherwise */}
      <div
        className={cn(
          "relative flex items-start justify-between gap-3 border-b px-5 py-4",
          highlight
            ? "border-zinc-900 bg-zinc-950 text-white"
            : "border-zinc-100 bg-zinc-50/60 text-zinc-950"
        )}
      >
        {highlight && <CardDotPattern className="text-white/10" />}
        <div className="relative">
          {highlight && (
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
              Up next
            </p>
          )}
          <p className="text-xl font-bold tracking-tight tabular-nums leading-tight">
            {formatIstTime(lesson.start_time)} – {formatIstTime(lesson.end_time)}
          </p>
          <p
            className={cn(
              "mt-0.5 text-xs font-medium",
              highlight ? "text-zinc-300" : "text-zinc-500"
            )}
          >
            {lessonKindLabel(lesson.lesson_kind)} · {lesson.duration_mins} min
          </p>
        </div>

        <div className="relative flex items-center gap-2">
          <LessonStatusBadge status={lesson.status} inverted={highlight} />
        </div>
      </div>

      {/* Body with subtle right-corner SVG watermark */}
      <div className="relative p-5">
        <div
          className="pointer-events-none absolute right-3 top-3 text-zinc-900/[0.06]"
          aria-hidden="true"
        >
          {isCompleted ? (
            <CheckSealSvg className="h-16 w-16" />
          ) : lesson.pickup_required ? (
            <RouteMapSvg className="h-16 w-16" />
          ) : (
            <SteeringWheelSvg className="h-16 w-16" />
          )}
        </div>

        <p className="relative text-lg font-semibold tracking-tight text-zinc-950">
          {lesson.learner_name}
        </p>

        <div className="relative mt-2.5 space-y-1.5 text-sm text-zinc-700">
          <p className="flex items-center gap-2">
            <Car className="h-4 w-4 shrink-0 text-zinc-400" />
            <span className="font-semibold text-zinc-900">{lesson.vehicle_code}</span>
            <span className="text-zinc-500">({lesson.vehicle_reg_no})</span>
          </p>
          {lesson.learner_phone && (
            <p className="flex items-center gap-2">
              <Phone className="h-4 w-4 shrink-0 text-zinc-400" />
              <a
                href={`tel:${lesson.learner_phone}`}
                className="font-medium tabular-nums text-zinc-900 underline-offset-2 hover:underline"
              >
                {lesson.learner_phone}
              </a>
            </p>
          )}
          {lesson.pickup_required && (
            <p className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-zinc-900" />
              <span>
                <span className="font-semibold text-zinc-950">Pick-up: </span>
                <span className="text-zinc-600">
                  {lesson.pickup_address || "Address not provided — call the learner"}
                </span>
              </span>
            </p>
          )}
        </div>

        {children && (
          <div className="relative mt-4 border-t border-zinc-100 pt-3.5">{children}</div>
        )}
      </div>
    </article>
  );
}

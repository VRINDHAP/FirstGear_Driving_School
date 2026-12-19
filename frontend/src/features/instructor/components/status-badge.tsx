import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { LessonStatus } from "@/types/shared";

// Locked status palette from plan.md §8: emerald = good, amber = attention, red = problem, slate = neutral.
const LESSON_STATUS_STYLES: Record<LessonStatus, { label: string; className: string }> = {
  COMPLETED: { label: "Completed", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  IN_PROGRESS: { label: "In Progress", className: "bg-amber-50 text-amber-700 border-amber-200" },
  LATE_CANCELLED: { label: "Late Cancelled", className: "bg-amber-50 text-amber-700 border-amber-200" },
  NO_SHOW: { label: "No Show", className: "bg-red-50 text-red-700 border-red-200" },
  CANCELLED: { label: "Cancelled", className: "bg-slate-100 text-slate-700 border-slate-200" },
  SCHEDULED: { label: "Scheduled", className: "bg-slate-100 text-slate-700 border-slate-200" },
};

export function LessonStatusBadge({ status }: { status: LessonStatus }) {
  const style = LESSON_STATUS_STYLES[status];
  return (
    <Badge variant="outline" className={cn("px-3 py-1 text-xs font-semibold", style.className)}>
      {style.label}
    </Badge>
  );
}

export function AvailabilityBadge({ isOnLeave }: { isOnLeave: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "px-3 py-1 text-xs font-semibold",
        isOnLeave
          ? "bg-amber-50 text-amber-700 border-amber-200"
          : "bg-emerald-50 text-emerald-700 border-emerald-200"
      )}
    >
      {isOnLeave ? "On Leave" : "On Duty"}
    </Badge>
  );
}

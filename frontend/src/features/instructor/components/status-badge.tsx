import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { LessonStatus } from "@/types/shared";

// Monochrome Black & White base + crisp purposeful semantic dots/accents for instant scanning.
const LESSON_STATUS_STYLES: Record<
  LessonStatus,
  { label: string; dot: string; className: string }
> = {
  COMPLETED: {
    label: "Completed",
    dot: "bg-emerald-500",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
  },
  IN_PROGRESS: {
    label: "In Progress",
    dot: "bg-amber-500",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  LATE_CANCELLED: {
    label: "Late Cancelled",
    dot: "bg-amber-500",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  NO_SHOW: {
    label: "No Show",
    dot: "bg-red-500",
    className: "border-red-200 bg-red-50 text-red-700",
  },
  CANCELLED: {
    label: "Cancelled",
    dot: "bg-zinc-400",
    className: "border-zinc-200 bg-zinc-100 text-zinc-600",
  },
  SCHEDULED: {
    label: "Scheduled",
    dot: "bg-zinc-900",
    className: "border-zinc-200 bg-white text-zinc-800",
  },
};

export function LessonStatusBadge({
  status,
  inverted = false,
}: {
  status: LessonStatus;
  inverted?: boolean;
}) {
  const style = LESSON_STATUS_STYLES[status];
  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        inverted ? "border-white/25 bg-white/10 text-white" : style.className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", inverted ? "bg-white" : style.dot)} />
      {style.label}
    </Badge>
  );
}

export function AvailabilityBadge({ isOnLeave }: { isOnLeave: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        isOnLeave
          ? "border-amber-300 bg-amber-50 text-amber-900"
          : "border-emerald-200 bg-emerald-50 text-emerald-800"
      )}
    >
      <span
        className={cn(
          "h-1.5 w-1.5 rounded-full",
          isOnLeave ? "bg-amber-500" : "bg-emerald-500"
        )}
      />
      {isOnLeave ? "On Leave" : "On Duty"}
    </Badge>
  );
}

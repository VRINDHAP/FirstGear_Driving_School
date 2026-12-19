import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { LessonStatus } from "@/types/shared";

// Crisp monochrome Black & White badge hierarchy:
// solid black = active/urgent, outlined dark = completed, subtle zinc = scheduled/neutral.
const LESSON_STATUS_STYLES: Record<LessonStatus, { label: string; className: string }> = {
  COMPLETED: {
    label: "Completed",
    className: "border-zinc-950 bg-zinc-950 text-white",
  },
  IN_PROGRESS: {
    label: "In Progress",
    className: "border-zinc-950 bg-white text-zinc-950 ring-1 ring-zinc-950",
  },
  LATE_CANCELLED: {
    label: "Late Cancelled",
    className: "border-zinc-400 bg-zinc-100 text-zinc-800",
  },
  NO_SHOW: {
    label: "No Show",
    className: "border-zinc-900 bg-zinc-900 text-white",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "border-zinc-200 bg-zinc-100 text-zinc-500",
  },
  SCHEDULED: {
    label: "Scheduled",
    className: "border-zinc-300 bg-white text-zinc-700",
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
        "px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        inverted ? "border-white/30 bg-white/10 text-white" : style.className
      )}
    >
      {style.label}
    </Badge>
  );
}

export function AvailabilityBadge({ isOnLeave }: { isOnLeave: boolean }) {
  return (
    <Badge
      variant="outline"
      className={cn(
        "px-2.5 py-0.5 text-[11px] font-semibold tracking-wide",
        isOnLeave
          ? "border-zinc-950 bg-white text-zinc-950 ring-1 ring-zinc-950"
          : "border-zinc-950 bg-zinc-950 text-white"
      )}
    >
      {isOnLeave ? "On Leave" : "On Duty"}
    </Badge>
  );
}

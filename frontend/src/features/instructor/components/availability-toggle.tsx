"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertPrismSvg, CardDotPattern } from "@/features/instructor/components/card-svgs";
import { AvailabilityBadge } from "@/features/instructor/components/status-badge";
import { InlineError } from "@/features/instructor/components/state-views";
import { useUpdateAvailability } from "@/features/instructor/hooks/use-instructor-availability";
import type { AvailabilityUpdateResponse } from "@/features/instructor/types";
import { formatIstDateTime } from "@/features/instructor/utils";
import { cn } from "@/lib/utils";

export function AvailabilityToggle({
  isOnLeave,
  leaveNote,
}: {
  isOnLeave: boolean;
  leaveNote: string | null;
}) {
  const [note, setNote] = useState("");
  const [lastResult, setLastResult] = useState<AvailabilityUpdateResponse | null>(null);
  const mutation = useUpdateAvailability();

  const handleToggle = () => {
    const goingOnLeave = !isOnLeave;
    mutation.mutate(
      { is_on_leave: goingOnLeave, leave_note: goingOnLeave ? note.trim() || "Sick leave" : null },
      {
        onSuccess: (data) => {
          setLastResult(goingOnLeave ? data : null);
          if (!goingOnLeave) setNote("");
        },
      }
    );
  };

  return (
    <div
      className={cn(
        "fg-card relative overflow-hidden rounded-xl border p-5 shadow-sm",
        isOnLeave ? "border-zinc-950 bg-zinc-950 text-white" : "border-zinc-200 bg-white text-zinc-950"
      )}
    >
      {isOnLeave && <CardDotPattern className="text-white/10" />}

      <div className="relative space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className={cn("hidden shrink-0 sm:block", isOnLeave ? "text-white/40" : "text-zinc-900/20")}>
              <AlertPrismSvg className="h-11 w-11" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2.5">
                <h2 className="text-base font-semibold tracking-tight">My Availability</h2>
                <AvailabilityBadge isOnLeave={isOnLeave} />
              </div>
              <p className={cn("text-sm", isOnLeave ? "text-zinc-300" : "text-zinc-600")}>
                {isOnLeave
                  ? `${leaveNote ?? "On leave"} — the office has been notified. You cannot start lessons.`
                  : "You are available for lessons. Mark sick leave if you cannot teach today."}
              </p>
            </div>
          </div>

          <Button
            variant={isOnLeave ? "secondary" : "outline"}
            onClick={handleToggle}
            disabled={mutation.isPending}
            className={cn(
              "fg-press min-h-11 shrink-0 rounded-lg font-medium",
              isOnLeave
                ? "bg-white text-zinc-950 hover:bg-zinc-200"
                : "border-zinc-300 bg-white text-zinc-950 hover:bg-zinc-950 hover:text-white"
            )}
          >
            {mutation.isPending ? "Updating..." : isOnLeave ? "Return On Duty" : "Mark Sick Leave"}
          </Button>
        </div>

        {!isOnLeave && (
          <div className="space-y-1.5">
            <label htmlFor="leave-note" className="text-xs font-medium text-zinc-600">
              Reason (optional)
            </label>
            <input
              id="leave-note"
              type="text"
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Fever, cannot take the morning shift"
              className="h-11 w-full max-w-xl rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 transition-colors focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
            />
          </div>
        )}

        {mutation.isError && <InlineError message={mutation.error.message} />}

        {isOnLeave && lastResult && (
          <div className="space-y-2 rounded-lg border border-white/20 bg-white/10 p-3 text-sm text-white">
            <p className="flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {lastResult.affected_lessons_count === 0
                ? "No upcoming lessons are affected."
                : `Admin was alerted to reassign ${lastResult.affected_lessons_count} upcoming lesson(s):`}
            </p>
            {lastResult.affected_lessons.length > 0 && (
              <ul className="space-y-0.5 pl-6 text-zinc-200 tabular-nums">
                {lastResult.affected_lessons.slice(0, 5).map((l) => (
                  <li key={l.lesson_id} className="list-disc">
                    {formatIstDateTime(l.start_time)} — {l.learner_name}
                  </li>
                ))}
                {lastResult.affected_lessons.length > 5 && (
                  <li className="list-none text-zinc-400">
                    + {lastResult.affected_lessons_count - 5} more
                  </li>
                )}
              </ul>
            )}
          </div>
        )}

        {!isOnLeave && mutation.isSuccess && (
          <p className="flex items-center gap-2 text-sm font-medium text-zinc-900">
            <CheckCircle2 className="h-4 w-4" />
            You are back on duty.
          </p>
        )}
      </div>
    </div>
  );
}

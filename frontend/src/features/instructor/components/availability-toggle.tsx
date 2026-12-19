"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AvailabilityBadge } from "@/features/instructor/components/status-badge";
import { InlineError } from "@/features/instructor/components/state-views";
import { useUpdateAvailability } from "@/features/instructor/hooks/use-instructor-availability";
import type { AvailabilityUpdateResponse } from "@/features/instructor/types";
import { formatIstDateTime } from "@/features/instructor/utils";

/**
 * Sick-leave card. Marking leave alerts Admin/Staff and lists the upcoming lessons that now
 * need another instructor, so the instructor sees exactly what their absence affects.
 */
export function AvailabilityToggle({
  isOnLeave,
  leaveNote,
}: {
  isOnLeave: boolean;
  leaveNote: string | null;
}) {
  const [note, setNote] = useState("");
  // Result of the last "go on leave" action, used to show the affected lessons.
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
    <Card className="border-slate-200 bg-white shadow-sm">
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <h2 className="text-base font-semibold text-slate-900">My Availability</h2>
              <AvailabilityBadge isOnLeave={isOnLeave} />
            </div>
            <p className="text-sm text-slate-600">
              {isOnLeave
                ? `${leaveNote ?? "On leave"} — the office has been told. You cannot start lessons.`
                : "You are available. Mark sick leave if you cannot teach today."}
            </p>
          </div>
          <Button
            variant={isOnLeave ? "default" : "outline"}
            onClick={handleToggle}
            disabled={mutation.isPending}
            className={isOnLeave ? "min-h-11 bg-blue-600 text-white hover:bg-blue-700" : "min-h-11"}
          >
            {mutation.isPending ? "Updating..." : isOnLeave ? "Return On Duty" : "Mark Sick Leave"}
          </Button>
        </div>

        {!isOnLeave && (
          <div className="space-y-1.5">
            <label htmlFor="leave-note" className="text-xs font-medium text-slate-700">
              Reason (optional)
            </label>
            <input
              id="leave-note"
              type="text"
              value={note}
              maxLength={300}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Fever, cannot take the morning shift"
              className="h-11 w-full max-w-xl rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>
        )}

        {mutation.isError && <InlineError message={mutation.error.message} />}

        {isOnLeave && lastResult && (
          <div className="space-y-2 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            <p className="flex items-center gap-2 font-medium">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {lastResult.affected_lessons_count === 0
                ? "No upcoming lessons are affected."
                : `Admin was alerted to reassign ${lastResult.affected_lessons_count} upcoming lesson(s):`}
            </p>
            {lastResult.affected_lessons.length > 0 && (
              <ul className="space-y-0.5 pl-6 tabular-nums">
                {lastResult.affected_lessons.slice(0, 5).map((l) => (
                  <li key={l.lesson_id} className="list-disc">
                    {formatIstDateTime(l.start_time)} — {l.learner_name}
                  </li>
                ))}
                {lastResult.affected_lessons.length > 5 && (
                  <li className="list-none text-amber-700">
                    + {lastResult.affected_lessons_count - 5} more
                  </li>
                )}
              </ul>
            )}
          </div>
        )}

        {!isOnLeave && mutation.isSuccess && (
          <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
            <CheckCircle2 className="h-4 w-4" />
            You are back on duty.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

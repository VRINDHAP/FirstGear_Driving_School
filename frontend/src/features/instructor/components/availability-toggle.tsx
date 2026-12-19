"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AvailabilityBadge } from "@/features/instructor/components/status-badge";
import { useUpdateAvailability } from "@/features/instructor/hooks/use-instructor-availability";

interface AvailabilityToggleProps {
  isOnLeave: boolean;
  leaveNote: string | null;
}

export function AvailabilityToggle({ isOnLeave, leaveNote }: AvailabilityToggleProps) {
  const [note, setNote] = useState(leaveNote ?? "");
  const [lastAffected, setLastAffected] = useState<number | null>(null);
  const mutation = useUpdateAvailability();

  const handleToggle = () => {
    const nextLeaveState = !isOnLeave;
    mutation.mutate(
      {
        is_on_leave: nextLeaveState,
        leave_note: nextLeaveState ? note.trim() || "Sick leave" : null,
      },
      {
        onSuccess: (data) => {
          setLastAffected(nextLeaveState ? data.affected_lessons_count : null);
          if (!nextLeaveState) setNote("");
        },
      }
    );
  };

  return (
    <Card className="border-slate-200 bg-white shadow-sm">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CardTitle className="text-base font-semibold text-slate-900">
              Shift Availability
            </CardTitle>
            <AvailabilityBadge isOnLeave={isOnLeave} />
          </div>
          <CardDescription className="text-sm text-slate-500">
            {isOnLeave
              ? leaveNote || "Marked unavailable. Admin has been notified."
              : "You are available for scheduled lessons."}
          </CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleToggle}
          disabled={mutation.isPending}
          className="min-h-10 w-full sm:w-auto"
        >
          {mutation.isPending
            ? "Updating..."
            : isOnLeave
              ? "Return On Duty"
              : "Mark Sick Leave"}
        </Button>
      </CardHeader>

      <CardContent className="space-y-3">
        {!isOnLeave && (
          <div className="space-y-1.5">
            <label
              htmlFor="leave-note"
              className="text-xs font-medium text-slate-600"
            >
              Optional note when marking sick leave
            </label>
            <input
              id="leave-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Fever, unavailable for morning shift"
              className="h-10 w-full max-w-xl rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
            />
          </div>
        )}

        {mutation.isError && (
          <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{mutation.error.message}</span>
          </div>
        )}

        {isOnLeave && lastAffected !== null && lastAffected > 0 && (
          <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-700">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              Alert sent to Admin to reassign{" "}
              <strong className="tabular-nums">{lastAffected}</strong> upcoming{" "}
              {lastAffected === 1 ? "lesson" : "lessons"}.
            </span>
          </div>
        )}

        {!isOnLeave && mutation.isSuccess && (
          <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>You are back on duty.</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

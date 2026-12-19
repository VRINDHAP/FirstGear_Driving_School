"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { parentApi } from "@/features/parent/api";
import { useParentChildren } from "@/features/parent/hooks/use-parent-children";
import type { ParentAttendanceResponse } from "@/features/parent/types";

function getAttendanceBadgeClass(status: string) {
  if (status === "COMPLETED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "LATE_CANCELLED") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "NO_SHOW" || status === "CANCELLED") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

function getAttendanceLabel(status: string) {
  if (status === "COMPLETED") return "ATTENDED";
  if (status === "NO_SHOW") return "MISSED";
  if (status === "LATE_CANCELLED") return "LATE CANCELLED";
  return status;
}

function formatDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ParentAttendancePage() {
  const { data: childrenList } = useParentChildren();
  const [selectedChildId, setSelectedChildId] = useState("");
  const [data, setData] = useState<ParentAttendanceResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadAttendance = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await parentApi.getAttendance(selectedChildId);
      setData(response.data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load attendance."
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedChildId]);

  useEffect(() => {
    void loadAttendance();
  }, [loadAttendance]);

  const summary = data?.summary || {
    total: 0,
    attended: 0,
    scheduled: 0,
    missed: 0,
    cancelled: 0,
    late_cancelled: 0,
  };
  const lessons = data?.lessons || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Attendance
          </h1>
          <p className="text-sm text-slate-500">
            Attendance summary and complete lesson log including late cancellations and missed sessions.
          </p>
        </div>

        {(childrenList?.length || 0) > 1 && (
          <select
            value={selectedChildId}
            onChange={(e) => setSelectedChildId(e.target.value)}
            aria-label="Select child"
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Linked Children</option>
            {childrenList?.map((child) => (
              <option key={child.learner_id} value={child.learner_id}>
                {child.full_name}
              </option>
            ))}
          </select>
        )}
      </div>

      {errorMessage !== "" && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadAttendance()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Attended</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-emerald-700">
              {isLoading ? "..." : summary.attended}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Scheduled</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-slate-900">
              {isLoading ? "..." : summary.scheduled}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Missed (No Show)</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-red-700">
              {isLoading ? "..." : summary.missed}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Cancelled / Late</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-amber-700">
              {isLoading ? "..." : `${summary.cancelled + summary.late_cancelled}`}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Attendance Log */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Attendance Log</CardTitle>
          <CardDescription className="text-slate-500">
            Cancellations less than 3 hours before start are marked LATE CANCELLED.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading attendance log...</p>
          ) : lessons.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No lesson records found yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Date &amp; Time</th>
                    <th className="py-2 pr-4 font-medium">Learner</th>
                    <th className="py-2 pr-4 font-medium">Instructor</th>
                    <th className="py-2 pr-4 font-medium">Vehicle</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Note</th>
                  </tr>
                </thead>
                <tbody>
                  {lessons.map((lesson) => (
                    <tr key={lesson.id} className="border-b border-slate-100">
                      <td className="py-3 pr-4 tabular-nums text-slate-700">
                        {formatDateTime(lesson.start_time)}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {lesson.learner_name}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">{lesson.instructor_name}</td>
                      <td className="py-3 pr-4 text-slate-700">{lesson.vehicle_code}</td>
                      <td className="py-3 pr-4">
                        <Badge className={getAttendanceBadgeClass(lesson.status)}>
                          {getAttendanceLabel(lesson.status)}
                        </Badge>
                      </td>
                      <td className="py-3 text-slate-600">
                        {lesson.cancellation_reason || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { parentApi } from "@/features/parent/api";
import { useParentChildren } from "@/features/parent/hooks/use-parent-children";
import type { ParentScheduleLesson } from "@/features/parent/types";

function getStatusBadgeClass(status: string) {
  if (status === "COMPLETED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "IN_PROGRESS") return "border-blue-200 bg-blue-50 text-blue-700";
  if (status === "LATE_CANCELLED") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "NO_SHOW" || status === "CANCELLED") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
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

function LessonTable({ lessons }: { lessons: ParentScheduleLesson[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-slate-500">
            <th className="py-2 pr-4 font-medium">Date &amp; Time</th>
            <th className="py-2 pr-4 font-medium">Learner</th>
            <th className="py-2 pr-4 font-medium">Instructor</th>
            <th className="py-2 pr-4 font-medium">Vehicle</th>
            <th className="py-2 pr-4 font-medium">Type</th>
            <th className="py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {lessons.map((lesson) => (
            <tr key={lesson.id} className="border-b border-slate-100">
              <td className="py-3 pr-4 tabular-nums text-slate-700">
                <div>{formatDateTime(lesson.start_time)}</div>
                <div className="text-xs text-slate-500">{lesson.duration_mins} mins</div>
              </td>
              <td className="py-3 pr-4 font-medium text-slate-900">
                {lesson.learner_name}
              </td>
              <td className="py-3 pr-4 text-slate-700">
                <div>{lesson.instructor_name}</div>
                {lesson.instructor_phone && (
                  <div className="text-xs text-slate-500">{lesson.instructor_phone}</div>
                )}
              </td>
              <td className="py-3 pr-4 text-slate-700">
                {lesson.vehicle_code}
                {lesson.vehicle_model ? ` — ${lesson.vehicle_model}` : ""}
              </td>
              <td className="py-3 pr-4 text-slate-700">{lesson.lesson_kind}</td>
              <td className="py-3">
                <Badge className={getStatusBadgeClass(lesson.status)}>
                  {lesson.status}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ParentSchedulePage() {
  const { data: childrenList } = useParentChildren();
  const [selectedChildId, setSelectedChildId] = useState("");
  const [upcoming, setUpcoming] = useState<ParentScheduleLesson[]>([]);
  const [past, setPast] = useState<ParentScheduleLesson[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadSchedule = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await parentApi.getSchedule(selectedChildId);
      setUpcoming(response.data?.upcoming || []);
      setPast(response.data?.past || []);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load lesson schedule."
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedChildId]);

  useEffect(() => {
    void loadSchedule();
  }, [loadSchedule]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Schedule
          </h1>
          <p className="text-sm text-slate-500">
            Read-only view of your child&apos;s upcoming and past driving lessons.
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
            onClick={() => void loadSchedule()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {/* Upcoming Lessons */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Upcoming Lessons</CardTitle>
          <CardDescription className="text-slate-500">
            Scheduled lessons starting from now.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading upcoming lessons...</p>
          ) : upcoming.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No upcoming lessons scheduled.</p>
          ) : (
            <LessonTable lessons={upcoming} />
          )}
        </CardContent>
      </Card>

      {/* Past Lessons */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Past Lessons</CardTitle>
          <CardDescription className="text-slate-500">
            Completed, cancelled, or missed lesson history.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading past lessons...</p>
          ) : past.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No past lessons recorded yet.</p>
          ) : (
            <LessonTable lessons={past} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import Link from "next/link";
import { AlertCircle, CalendarDays, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AvailabilityToggle } from "@/features/instructor/components/availability-toggle";
import { TodayLessonsList } from "@/features/instructor/components/today-lessons-list";
import { useInstructorDashboard } from "@/features/instructor/hooks/use-instructor-dashboard";

export default function InstructorDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useInstructorDashboard();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Instructor Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Today&apos;s lessons, shift availability, and monthly teaching hours.
          </p>
        </div>
        <Link
          href="/instructor/timetable"
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
        >
          <CalendarDays className="h-4 w-4" />
          Open Timetable
        </Link>
      </div>

      {isLoading && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white"
              />
            ))}
          </div>
          <div className="h-32 animate-pulse rounded-lg border border-slate-200 bg-white" />
          <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      )}

      {isError && (
        <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error instanceof Error ? error.message : "Failed to load dashboard."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Today&apos;s Lessons
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {data.today_lessons_count}
                </CardTitle>
                <p className="text-xs text-slate-500">
                  {data.shift ? `${data.shift.replace("_", " ")} shift` : "Scheduled today"}
                </p>
              </CardHeader>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Completed (This Month)
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {data.completed_this_month}
                </CardTitle>
                <p className="text-xs text-slate-500">Lessons logged</p>
              </CardHeader>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Hours Taught (Month)
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {data.hours_taught_this_month.toFixed(1)} hrs
                </CardTitle>
                <p className="text-xs text-slate-500">Synced with payroll</p>
              </CardHeader>
            </Card>
          </div>

          <AvailabilityToggle isOnLeave={data.is_on_leave} leaveNote={data.leave_note} />
          <TodayLessonsList lessons={data.today_lessons} />
        </>
      )}
    </div>
  );
}

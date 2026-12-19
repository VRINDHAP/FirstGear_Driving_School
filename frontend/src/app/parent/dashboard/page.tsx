"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AlertCircle, ArrowRight, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { parentApi } from "@/features/parent/api";
import type { ParentDashboardChild } from "@/features/parent/types";
import { formatINR } from "@/lib/utils";

const QUICK_LINKS = [
  { title: "Learner Profile", description: "Course, vehicle & assigned instructor.", href: "/parent/learner-profile" },
  { title: "Schedule", description: "Upcoming and past driving lessons.", href: "/parent/schedule" },
  { title: "Attendance", description: "Attended, missed & cancelled log.", href: "/parent/attendance" },
  { title: "Progress & Quiz", description: "Instructor feedback & mock test scores.", href: "/parent/progress" },
  { title: "RTO Licence", description: "LLR, 30-day wait, DL test dates.", href: "/parent/licence" },
  { title: "Payments & Receipts", description: "GST invoices, paid & balance due.", href: "/parent/payments" },
];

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

export default function ParentDashboardPage() {
  const [children, setChildren] = useState<ParentDashboardChild[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await parentApi.getDashboard();
      setChildren(response.data?.children || []);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load parent dashboard."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Parent Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Track your child&apos;s driving course progress, upcoming lessons, licence status, and fee balance.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadDashboard()}
          className="gap-1.5 bg-white"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Error State */}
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
            onClick={() => void loadDashboard()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="space-y-3 p-6">
            <div className="h-6 w-48 animate-pulse rounded bg-slate-100" />
            <div className="h-20 animate-pulse rounded bg-slate-50" />
          </CardContent>
        </Card>
      )}

      {/* Empty State */}
      {!isLoading && !errorMessage && children.length === 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="py-10 text-center text-sm text-slate-500">
            No linked learner accounts were found. Please contact the driving school office to link your child.
          </CardContent>
        </Card>
      )}

      {/* Linked Child Overview Cards */}
      {!isLoading &&
        !errorMessage &&
        children.map((child) => (
          <Card key={child.learner_id} className="border-slate-200 bg-white shadow-sm">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-lg text-slate-900">{child.full_name}</CardTitle>
                  <CardDescription className="text-slate-500">
                    {child.course_name || "Not enrolled in a course yet"}
                    {child.phone ? ` • ${child.phone}` : ""}
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    className={
                      child.kyc_verified
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                    }
                  >
                    {child.kyc_verified ? "KYC VERIFIED" : "KYC PENDING"}
                  </Badge>
                  {child.enrollment_status && (
                    <Badge className="border-blue-200 bg-blue-50 text-blue-700">
                      {child.enrollment_status}
                    </Badge>
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Lesson Progress</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">
                    {child.lessons_completed}/{child.total_lessons}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {child.lessons_remaining} remaining
                  </p>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Attendance</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">
                    {child.attendance_summary.attended} attended
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    {child.attendance_summary.no_show} missed •{" "}
                    {child.attendance_summary.cancelled +
                      child.attendance_summary.late_cancelled}{" "}
                    cancelled
                  </p>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Licence Stage</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">
                    {child.licence_stage
                      ? child.licence_stage.replaceAll("_", " ")
                      : "Not started"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {child.dl_test_date
                      ? `Test: ${formatDateTime(child.dl_test_date)}`
                      : "No test date yet"}
                  </p>
                </div>

                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Pending Fee Balance</p>
                  <p className="mt-1 text-xl font-semibold tabular-nums text-slate-900">
                    {formatINR(child.balance_due)}
                  </p>
                  <p className="text-xs text-slate-500 tabular-nums">
                    Paid {formatINR(child.total_paid)}
                  </p>
                </div>
              </div>

              <div className="rounded-md border border-slate-200 bg-white p-3 text-sm">
                <span className="font-medium text-slate-700">Next Upcoming Lesson: </span>
                {child.upcoming_lesson ? (
                  <span className="text-slate-900">
                    {formatDateTime(child.upcoming_lesson.start_time)} (
                    {child.upcoming_lesson.duration_mins} mins) with{" "}
                    {child.upcoming_lesson.instructor_name} •{" "}
                    {child.upcoming_lesson.vehicle_code}
                  </span>
                ) : (
                  <span className="text-slate-500">No upcoming lesson scheduled.</span>
                )}
              </div>
            </CardContent>
          </Card>
        ))}

      {/* Navigation Links */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Quick Links</CardTitle>
          <CardDescription className="text-slate-500">
            View detailed records for your linked learner.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {QUICK_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-blue-300 hover:bg-blue-50/40"
              >
                <div>
                  <p className="font-medium text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.description}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import Link from "next/link";
import { AlertCircle, ArrowRight, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useStaffDashboard } from "@/features/staff/hooks/use-staff-dashboard";
import { formatINR } from "@/lib/utils";

const QUICK_LINKS = [
  {
    title: "Enquiries",
    description: "Capture calls, walk-ins, and WhatsApp leads.",
    href: "/staff/enquiries",
  },
  {
    title: "Admissions",
    description: "Convert enquiries and assign learners to courses.",
    href: "/staff/admissions",
  },
  {
    title: "Learners",
    description: "Search learners and update profile or KYC details.",
    href: "/staff/learners",
  },
  {
    title: "Timetable",
    description: "Schedule lesson slots and track lesson status.",
    href: "/staff/timetable",
  },
  {
    title: "Licence Tracking",
    description: "Update LLR/DL stages and RTO test dates.",
    href: "/staff/licence-tracking",
  },
  {
    title: "Payments",
    description: "View invoices and record Cash, Card, or UPI payments.",
    href: "/staff/payments",
  },
];

export default function StaffDashboardPage() {
  const { data, isLoading, isError, error, refetch } = useStaffDashboard();

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Office Staff &amp; Tutor Desk Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Live overview of enquiries, active learners, upcoming lessons, licences, and pending dues.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
          className="gap-1.5 bg-white"
        >
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {/* Error State */}
      {isError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              {error instanceof Error ? error.message : "Could not load dashboard summary."}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {/* KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Total Enquiries</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-slate-900">
              {isLoading ? "..." : data?.total_enquiries_count ?? 0}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Pending Enquiries</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-amber-700">
              {isLoading ? "..." : data?.pending_enquiries_count ?? 0}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Active Learners</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-emerald-700">
              {isLoading ? "..." : data?.active_learners_count ?? 0}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Upcoming Lessons</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-blue-700">
              {isLoading ? "..." : data?.upcoming_lessons_count ?? 0}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Pending Licences</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-slate-900">
              {isLoading ? "..." : data?.pending_licences_count ?? 0}
            </CardTitle>
            <p className="text-xs text-slate-500 tabular-nums">
              {isLoading
                ? "Checking expiry dates..."
                : `${data?.expiring_licences_count ?? 0} expiring in 30 days`}
            </p>
          </CardHeader>
        </Card>

        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Pending Payments</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-slate-900">
              {isLoading ? "..." : formatINR(data?.pending_balance_total ?? 0)}
            </CardTitle>
            <p className="text-xs text-slate-500 tabular-nums">
              {isLoading
                ? "Checking invoices..."
                : `${data?.unpaid_invoices_count ?? 0} open invoices • ${data?.pending_kyc_count ?? 0} KYC pending`}
            </p>
          </CardHeader>
        </Card>
      </div>

      {/* Quick Links */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Quick Actions</CardTitle>
          <CardDescription className="text-slate-500">
            Jump directly to any Staff Desk page.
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

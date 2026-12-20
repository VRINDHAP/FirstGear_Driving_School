"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useStaffDashboard } from "@/features/staff/hooks/use-staff-dashboard";
import { formatINR } from "@/lib/utils";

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
    </div>
  );
}

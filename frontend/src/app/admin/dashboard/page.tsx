"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Car,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AddTeamMemberCard } from "@/features/admin/components/add-team-member-card";
import { useAdminDashboard } from "@/features/admin/hooks/use-admin-dashboard";
import type { DashboardPeriod } from "@/features/admin/types";
import { formatINR } from "@/lib/utils";

const PERIOD_OPTIONS: { value: DashboardPeriod; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

const PERIOD_SUBTITLES: Record<DashboardPeriod, string> = {
  today: "Collected today (IST)",
  week: "Collected last 7 days",
  month: "Collected this month",
};

function getExpiryBadgeClass(daysRemaining: number): string {
  if (daysRemaining <= 7) return "border-red-200 bg-red-50 text-red-700";
  return "border-amber-200 bg-amber-50 text-amber-700";
}

export default function AdminDashboardPage() {
  const [period, setPeriod] = useState<DashboardPeriod>("month");
  const { data, isLoading, isError, error, refetch } = useAdminDashboard(period);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Owner &amp; Operations Dashboard
          </h1>
          <p className="text-sm text-slate-500">
            Live revenue, outstanding dues, fleet status, and RTO expiry alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-md border border-slate-200 bg-white p-0.5"
            role="group"
            aria-label="Dashboard period filter"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPeriod(opt.value)}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                  period === opt.value
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <Link
            href="/admin/timetable"
            className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700"
          >
            <CalendarDays className="h-4 w-4" />
            Master Timetable
          </Link>
        </div>
      </div>

      {isLoading && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-lg border border-slate-200 bg-white"
              />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
            <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
          </div>
        </div>
      )}

      {isError && (
        <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              {error instanceof Error ? error.message : "Failed to load owner dashboard."}
            </span>
          </div>
          <Button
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

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Revenue ({PERIOD_OPTIONS.find((o) => o.value === data.period)?.label})
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {formatINR(data.total_revenue_inr)}
                </CardTitle>
                <p className="text-xs text-slate-500">{PERIOD_SUBTITLES[data.period]}</p>
              </CardHeader>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Outstanding Dues
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {formatINR(data.outstanding_dues_inr)}
                </CardTitle>
                <p className="text-xs text-slate-500">
                  Total unpaid &amp; partial invoices
                </p>
              </CardHeader>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Active Learners &amp; Fleet
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {data.active_learners}
                </CardTitle>
                <p className="text-xs text-slate-500">
                  {data.available_vehicles}/{data.total_vehicles} available ({data.cars_count} cars,{" "}
                  {data.scooters_count} scooters)
                </p>
              </CardHeader>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Expiring Licences (&lt;30d)
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {data.expiring_licences_count}
                </CardTitle>
                <p className="text-xs text-slate-500">
                  {data.breakdown_vehicles} breakdown • {data.maintenance_vehicles} maintenance
                </p>
              </CardHeader>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 p-5 pb-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                    Urgent Breakdown Alerts
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    Vehicles needing immediate reassignment
                  </CardDescription>
                </div>
                <Link
                  href="/admin/vehicles"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Open Fleet
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent className="p-5 pt-2">
                {data.urgent_breakdowns.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-4 text-sm text-slate-600">
                    <Car className="h-4 w-4 text-emerald-600" />
                    All vehicles are operational. No active breakdowns.
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {data.urgent_breakdowns.map((vehicle) => (
                      <li
                        key={vehicle.id}
                        className="flex items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-900">
                            {vehicle.code} — {vehicle.model_name}
                          </p>
                          <p className="text-xs text-slate-500">{vehicle.registration_no}</p>
                        </div>
                        <Badge
                          variant="outline"
                          className="border-red-200 bg-red-50 text-red-700"
                        >
                          BREAKDOWN
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 p-5 pb-3">
                <div>
                  <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                    <ShieldAlert className="h-4 w-4 text-amber-600" />
                    Expiring Learner&apos;s Licences
                  </CardTitle>
                  <CardDescription className="text-xs text-slate-500">
                    6-month LL expiry within the next 30 days
                  </CardDescription>
                </div>
                <Link
                  href="/admin/licences"
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Open RTO
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </CardHeader>
              <CardContent className="p-5 pt-2">
                {data.expiring_licences.length === 0 ? (
                  <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-4 text-sm text-slate-600">
                    No Learner&apos;s Licences expiring in the next 30 days.
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {data.expiring_licences.map((lic) => (
                      <li
                        key={lic.id}
                        className="flex items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-900">{lic.learner_name}</p>
                          <p className="text-xs text-slate-500">
                            {lic.ll_number || "LL pending"} • Expires {lic.ll_expiry_date}
                          </p>
                        </div>
                        <Badge variant="outline" className={getExpiryBadgeClass(lic.days_remaining)}>
                          {lic.days_remaining <= 0
                            ? "EXPIRED"
                            : `${lic.days_remaining}d left`}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>

          <AddTeamMemberCard />
        </>
      )}
    </div>
  );
}

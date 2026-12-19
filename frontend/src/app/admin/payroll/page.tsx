"use client";

import { useState } from "react";
import { AlertCircle, Calculator, CheckCircle2, RefreshCw, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useAdminPayroll,
  useGeneratePayroll,
  useUpdatePayrollStatus,
} from "@/features/admin/hooks/use-admin-payroll";
import type { PayrollStatus } from "@/features/admin/types";
import { formatINR } from "@/lib/utils";

function getCurrentMonthValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

function getPayrollBadgeClass(status: PayrollStatus): string {
  if (status === "PAID") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "APPROVED") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-slate-200 bg-slate-100 text-slate-700";
}

export default function AdminPayrollPage() {
  const [month, setMonth] = useState(getCurrentMonthValue);
  const { data, isLoading, isError, error, refetch } = useAdminPayroll(month);
  const generateMutation = useGeneratePayroll();
  const statusMutation = useUpdatePayrollStatus();

  const records = data?.records ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Instructor Payroll
          </h1>
          <p className="text-sm text-slate-500">
            Auto-calculated from completed lesson hours × hourly rate. Safe to re-generate drafts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Payroll month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
          />
          <Button
            onClick={() => generateMutation.mutate(month)}
            disabled={generateMutation.isPending}
            className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
          >
            <Calculator className="h-4 w-4" />
            {generateMutation.isPending ? "Generating..." : "Generate Payroll"}
          </Button>
        </div>
      </div>

      {generateMutation.isSuccess && generateMutation.data && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>
            Updated {generateMutation.data.generated_count ?? 0} payroll row(s) for {month}
            {(generateMutation.data.skipped_paid_count ?? 0) > 0
              ? ` (${generateMutation.data.skipped_paid_count} already PAID skipped).`
              : "."}
          </span>
        </div>
      )}

      {(generateMutation.isError || statusMutation.isError) && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            {generateMutation.error instanceof Error
              ? generateMutation.error.message
              : statusMutation.error instanceof Error
                ? statusMutation.error.message
                : "Payroll action failed."}
          </span>
        </div>
      )}

      {data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                Instructors
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                {data.summary.instructor_count}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                Completed Hours
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                {data.summary.total_hours.toFixed(2)} hrs
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                Total Net Payout
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                {formatINR(data.summary.total_net_pay_inr)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                Paid / Pending
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-emerald-700">
                {data.summary.paid_count} / {data.summary.pending_count}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      )}

      {isLoading && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="space-y-3 p-6">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-12 animate-pulse rounded-md border border-slate-100 bg-slate-50"
              />
            ))}
          </CardContent>
        </Card>
      )}

      {isError && (
        <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error instanceof Error ? error.message : "Failed to load payroll."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !isError && records.length === 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Wallet className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">No payroll generated for {month}</p>
            <p className="text-xs text-slate-500">
              Click Generate Payroll to compute payouts from completed lessons.
            </p>
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && records.length > 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Instructor</th>
                  <th className="px-5 py-3 text-right">Lessons</th>
                  <th className="px-5 py-3 text-right">Hours</th>
                  <th className="px-5 py-3 text-right">Rate/hr</th>
                  <th className="px-5 py-3 text-right">Net Pay</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {records.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{rec.instructor_name}</p>
                      <p className="text-xs text-slate-500">
                        {rec.shift || "Instructor"} {rec.instructor_phone ? `• ${rec.instructor_phone}` : ""}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">
                      {rec.total_lessons}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">
                      {rec.total_hours.toFixed(2)}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">
                      {formatINR(rec.hourly_rate)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-medium tabular-nums text-slate-900">
                      {formatINR(rec.net_pay)}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="outline" className={getPayrollBadgeClass(rec.status)}>
                        {rec.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {rec.status === "DRAFT" && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ payrollId: rec.id, status: "APPROVED" })
                            }
                          >
                            Approve
                          </Button>
                        )}
                        {rec.status !== "PAID" ? (
                          <Button
                            size="sm"
                            disabled={statusMutation.isPending}
                            onClick={() =>
                              statusMutation.mutate({ payrollId: rec.id, status: "PAID" })
                            }
                            className="bg-blue-600 text-white hover:bg-blue-700"
                          >
                            Mark Paid
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">Settled</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

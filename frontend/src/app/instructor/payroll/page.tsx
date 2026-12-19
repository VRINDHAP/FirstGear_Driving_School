"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useInstructorPayroll } from "@/features/instructor/hooks/use-instructor-payroll";
import { cn, formatINR } from "@/lib/utils";

const PAYROLL_STATUS_STYLES = {
  PAID: "border-emerald-200 bg-emerald-50 text-emerald-700",
  APPROVED: "border-amber-200 bg-amber-50 text-amber-700",
  DRAFT: "border-slate-200 bg-slate-100 text-slate-700",
};

export default function InstructorPayrollPage() {
  const { data, isLoading, isError, error, refetch } = useInstructorPayroll();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          My Teaching Hours &amp; Payout
        </h1>
        <p className="text-sm text-slate-500">
          Monthly payout calculated from completed lesson hours.
        </p>
      </div>

      {isLoading && (
        <div className="h-64 animate-pulse rounded-lg border border-slate-200 bg-white" />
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

      {data && !isLoading && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-slate-900">
              Monthly Payout History
            </CardTitle>
            <CardDescription className="text-sm text-slate-500">
              Current hourly rate:{" "}
              <span className="font-semibold text-slate-900 tabular-nums">
                {formatINR(data.hourly_rate)}/hr
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent>
            {data.records.length === 0 ? (
              <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center text-sm text-slate-600">
                No monthly payroll records generated yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs font-medium text-slate-500">
                    <tr>
                      <th className="py-3 pr-4">Month</th>
                      <th className="py-3 pr-4 text-right">Lessons</th>
                      <th className="py-3 pr-4 text-right">Hours</th>
                      <th className="py-3 pr-4 text-right">Gross</th>
                      <th className="py-3 pr-4 text-right">Net Pay</th>
                      <th className="py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {data.records.map((rec) => (
                      <tr key={rec.id} className="text-slate-700">
                        <td className="py-3 pr-4 font-medium text-slate-900 tabular-nums">
                          {rec.period_month}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums">{rec.total_lessons}</td>
                        <td className="py-3 pr-4 text-right tabular-nums">
                          {Number(rec.total_hours).toFixed(1)}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums">
                          {formatINR(rec.gross_pay)}
                        </td>
                        <td className="py-3 pr-4 text-right font-semibold text-slate-900 tabular-nums">
                          {formatINR(rec.net_pay)}
                        </td>
                        <td className="py-3 text-right">
                          <Badge
                            variant="outline"
                            className={cn("font-medium", PAYROLL_STATUS_STYLES[rec.status])}
                          >
                            {rec.status}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

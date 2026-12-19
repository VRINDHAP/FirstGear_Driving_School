"use client";

// Earnings: a live estimate for this month plus the official payroll history.
// Pay is based on COMPLETED lesson hours × hourly rate. Admin generates the official records;
// instructors can only view them.
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/features/instructor/components/page-header";
import {
  CheckSealSvg,
  SpeedGaugeSvg,
  SteeringWheelSvg,
} from "@/features/instructor/components/card-svgs";
import { StatCard } from "@/features/instructor/components/stat-card";
import { EmptyCard, ErrorCard, LoadingCards } from "@/features/instructor/components/state-views";
import { useInstructorPayroll } from "@/features/instructor/hooks/use-instructor-payroll";
import { cn, formatINR } from "@/lib/utils";

// Locked status palette: PAID = emerald, APPROVED = amber (waiting for payment), DRAFT = slate.
const PAYROLL_STATUS_STYLES = {
  PAID: "border-zinc-950 bg-zinc-950 text-white",
  APPROVED: "border-zinc-950 bg-white text-zinc-950 ring-1 ring-zinc-950",
  DRAFT: "border-zinc-300 bg-zinc-100 text-zinc-700",
} as const;

export default function InstructorPayrollPage() {
  const { data, isLoading, isError, error, refetch } = useInstructorPayroll();

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Earnings"
        subtitle="Paid for the hours you teach — completed lessons only."
      />

      {isLoading && <LoadingCards count={2} />}

      {isError && (
        <ErrorCard
          message={error instanceof Error ? error.message : "Could not load your earnings."}
          onRetry={() => void refetch()}
        />
      )}

      {data && (
        <>
          {data.current_month && (
            <section className="space-y-3" aria-label="This month">
              <h2 className="text-lg font-semibold text-zinc-950">
                This month <span className="text-sm font-normal text-zinc-500">({data.current_month.period_month})</span>
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard
                  label="Lessons taught"
                  value={data.current_month.total_lessons}
                  illustration={<SteeringWheelSvg className="h-12 w-12" />}
                />
                <StatCard
                  label="Hours taught"
                  value={data.current_month.total_hours.toFixed(1)}
                  illustration={<SpeedGaugeSvg className="h-12 w-12" />}
                />
                <StatCard
                  label="Hourly rate"
                  value={formatINR(data.current_month.hourly_rate)}
                  illustration={<CheckSealSvg className="h-12 w-12" />}
                />
                <StatCard
                  label="Estimated earnings"
                  value={formatINR(data.current_month.estimated_gross)}
                  helper="Before deductions"
                  tone="inverted"
                  illustration={<SpeedGaugeSvg className="h-12 w-12" />}
                />
              </div>
            </section>
          )}

          <section className="space-y-3" aria-label="Payroll history">
            <h2 className="text-lg font-semibold text-zinc-950">Payout history</h2>
            {data.records.length === 0 ? (
              <EmptyCard message="No payroll has been generated yet." hint="Admin generates payroll after each month." />
            ) : (
              <Card className="border-zinc-200 bg-white shadow-sm">
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-zinc-200 text-xs font-medium text-zinc-600">
                        <tr>
                          <th className="px-4 py-3">Month</th>
                          <th className="px-4 py-3 text-right">Lessons</th>
                          <th className="px-4 py-3 text-right">Hours</th>
                          <th className="px-4 py-3 text-right">Gross</th>
                          <th className="px-4 py-3 text-right">Net pay</th>
                          <th className="px-4 py-3 text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-200">
                        {data.records.map((rec) => (
                          <tr key={rec.id} className="text-zinc-700">
                            <td className="px-4 py-3 font-medium tabular-nums text-zinc-950">{rec.period_month}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{rec.total_lessons}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{Number(rec.total_hours).toFixed(1)}</td>
                            <td className="px-4 py-3 text-right tabular-nums">{formatINR(rec.gross_pay)}</td>
                            <td className="px-4 py-3 text-right text-base font-semibold tabular-nums text-zinc-950">
                              {formatINR(rec.net_pay)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <Badge variant="outline" className={cn("px-3 py-1 font-semibold", PAYROLL_STATUS_STYLES[rec.status])}>
                                {rec.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </section>
        </>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { AlertCircle, Download, FileDown, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminReports } from "@/features/admin/hooks/use-admin-reports";
import type { AdminReportsSummary, DashboardPeriod } from "@/features/admin/types";
import { downloadAdminReportPdf } from "@/lib/download-pdf";
import { formatINR } from "@/lib/utils";

const PERIOD_OPTIONS: { value: DashboardPeriod; label: string }[] = [
  { value: "today", label: "Today" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function downloadReportsCsv(report: AdminReportsSummary) {
  const lines: string[] = [
    `FirstGear Driving School Report (${report.period.toUpperCase()})`,
    "Metric,Value",
    `Total Income (INR),${report.headline.total_income_inr}`,
    `Total Running Cost (INR),${report.headline.total_running_cost_inr}`,
    `First-Try RTO Pass Rate (%),${report.headline.first_try_pass_rate_pct}`,
    `Enquiry Conversion Rate (%),${report.headline.enquiry_conversion_rate_pct}`,
    "",
    "Income Per Course",
    "Course,Invoices,Billed (INR),Collected (INR)",
    ...report.income_per_course.map((c) =>
      [c.course_name, c.invoice_count, c.billed_inr, c.collected_inr]
        .map(escapeCsvCell)
        .join(",")
    ),
    "",
    "Running Cost Per Vehicle",
    "Vehicle,Model,Fuel (INR),Maintenance/Repairs (INR),Total (INR)",
    ...report.running_cost_per_vehicle.map((v) =>
      [v.vehicle_code, v.model_name, v.fuel_cost_inr, v.maintenance_cost_inr, v.total_cost_inr]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `firstgear-report-${report.period}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function AdminReportsPage() {
  const [period, setPeriod] = useState<DashboardPeriod>("month");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState("");
  const { data, isLoading, isError, error, refetch } = useAdminReports(period);

  async function handleDownloadPdf() {
    setPdfError("");
    setPdfBusy(true);
    try {
      await downloadAdminReportPdf(period);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Failed to download report PDF.");
    } finally {
      setPdfBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Owner Analytics &amp; Reports
          </h1>
          <p className="text-sm text-slate-500">
            Income per course, fleet running cost, first-try RTO pass rate, and conversion metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="inline-flex rounded-md border border-slate-200 bg-white p-0.5">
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

          <Button
            variant="outline"
            size="sm"
            disabled={!data || pdfBusy}
            onClick={() => void handleDownloadPdf()}
            className="gap-1.5"
          >
            <FileDown className="h-4 w-4" />
            {pdfBusy ? "Generating..." : "Download PDF"}
          </Button>

          <Button
            size="sm"
            disabled={!data}
            onClick={() => data && downloadReportsCsv(data)}
            className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {pdfError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{pdfError}</span>
        </div>
      )}

      {isLoading && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white"
              />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="h-56 animate-pulse rounded-lg border border-slate-200 bg-white" />
            <div className="h-56 animate-pulse rounded-lg border border-slate-200 bg-white" />
          </div>
        </div>
      )}

      {isError && (
        <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error instanceof Error ? error.message : "Failed to load reports."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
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
                  Income ({data.period})
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-emerald-700">
                  {formatINR(data.headline.total_income_inr)}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Fleet Running Cost
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {formatINR(data.headline.total_running_cost_inr)}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  First-Try RTO Pass Rate
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {data.headline.first_try_pass_rate_pct}%
                </CardTitle>
                <p className="text-xs text-slate-500">
                  {data.rto_metrics.first_try_passed_count}/{data.rto_metrics.decided_count} decided tests
                </p>
              </CardHeader>
            </Card>
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Enquiry Conversion
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {data.headline.enquiry_conversion_rate_pct}%
                </CardTitle>
                <p className="text-xs text-slate-500">
                  {data.enquiry_metrics.converted_count}/{data.enquiry_metrics.total_enquiries} enquiries
                </p>
              </CardHeader>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5 pb-3">
                <CardTitle className="text-base font-semibold text-slate-900">
                  Income per Course
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Billed vs. collected amounts for invoices created in this period
                </CardDescription>
              </CardHeader>
              {data.income_per_course.length === 0 ? (
                <CardContent className="py-8 text-center text-sm text-slate-500">
                  No invoice data in this period yet.
                </CardContent>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-y border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <tr>
                        <th className="px-5 py-2.5">Course</th>
                        <th className="px-5 py-2.5 text-right">Invoices</th>
                        <th className="px-5 py-2.5 text-right">Billed</th>
                        <th className="px-5 py-2.5 text-right">Collected</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.income_per_course.map((row) => (
                        <tr key={row.course_code}>
                          <td className="px-5 py-3 font-medium text-slate-900">
                            {row.course_name}
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums text-slate-600">
                            {row.invoice_count}
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums text-slate-700">
                            {formatINR(row.billed_inr)}
                          </td>
                          <td className="px-5 py-3 text-right font-medium tabular-nums text-slate-900">
                            {formatINR(row.collected_inr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5 pb-3">
                <CardTitle className="text-base font-semibold text-slate-900">
                  Running Cost per Vehicle
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Fuel, service, repair, and breakdown costs logged in this period
                </CardDescription>
              </CardHeader>
              {data.running_cost_per_vehicle.length === 0 ? (
                <CardContent className="py-8 text-center text-sm text-slate-500">
                  No vehicle expenses logged in this period yet.
                </CardContent>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-y border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                      <tr>
                        <th className="px-5 py-2.5">Vehicle</th>
                        <th className="px-5 py-2.5 text-right">Fuel</th>
                        <th className="px-5 py-2.5 text-right">Repair/Svc</th>
                        <th className="px-5 py-2.5 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {data.running_cost_per_vehicle.map((row) => (
                        <tr key={row.vehicle_id}>
                          <td className="px-5 py-3">
                            <p className="font-medium text-slate-900">{row.vehicle_code}</p>
                            <p className="text-xs text-slate-500">{row.model_name}</p>
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums text-slate-700">
                            {formatINR(row.fuel_cost_inr)}
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums text-slate-700">
                            {formatINR(row.maintenance_cost_inr)}
                          </td>
                          <td className="px-5 py-3 text-right font-medium tabular-nums text-slate-900">
                            {formatINR(row.total_cost_inr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

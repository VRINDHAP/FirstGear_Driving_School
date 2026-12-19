"use client";

import { useState } from "react";
import { AlertCircle, Edit3, RefreshCw, Search, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LicenceEditModal } from "@/features/admin/components/licence-edit-modal";
import { useAdminLicences } from "@/features/admin/hooks/use-admin-licences";
import type { AdminLicenceItem, LicenceStage } from "@/features/admin/types";

function getStageBadgeClass(stage: LicenceStage): string {
  if (stage === "DL_PASSED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (stage === "DL_FAILED") return "border-red-200 bg-red-50 text-red-700";
  if (stage === "DL_ELIGIBLE" || stage === "DL_TEST_BOOKED") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

function getExpiryBadgeClass(tier: AdminLicenceItem["expiry_tier"]): string {
  if (tier === "EXPIRED" || tier === "7_DAYS") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  if (tier === "14_DAYS" || tier === "30_DAYS") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  return "border-emerald-200 bg-emerald-50 text-emerald-700";
}

export default function AdminLicencesPage() {
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<LicenceStage | "all">("all");
  const [selectedLicence, setSelectedLicence] = useState<AdminLicenceItem | null>(null);

  const { data, isLoading, isError, error, refetch } = useAdminLicences({
    stage: stageFilter,
    search,
  });

  const licences = data?.licences ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          RTO Licence Pipeline
        </h1>
        <p className="text-sm text-slate-500">
          30-day DL wait enforcement, 6-month LL expiry alerts (30/14/7 days), and test-day car reservations.
        </p>
      </div>

      {data && (
        <>
          {data.summary.expiring_30d_count > 0 && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" />
              <span>
                <strong>{data.summary.expiring_30d_count}</strong> Learner&apos;s Licence(s) are expiring within 30 days or already expired.
              </span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Total Applications
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {data.summary.total}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Expiring (&lt;30d)
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-amber-700">
                  {data.summary.expiring_30d_count}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  DL Ready / Booked
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {data.summary.dl_ready_or_booked_count}
                </CardTitle>
              </CardHeader>
            </Card>
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  DL Passed
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-emerald-700">
                  {data.summary.dl_passed_count}
                </CardTitle>
              </CardHeader>
            </Card>
          </div>
        </>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search learner, phone, or LL number..."
            className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>

        <select
          aria-label="Filter by RTO stage"
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value as LicenceStage | "all")}
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
        >
          <option value="all">All Stages</option>
          <option value="DOCUMENTS_PENDING">DOCUMENTS PENDING</option>
          <option value="DOCUMENTS_COLLECTED">DOCUMENTS COLLECTED</option>
          <option value="LL_APPLIED">LL APPLIED</option>
          <option value="LL_TEST_SCHEDULED">LL TEST SCHEDULED</option>
          <option value="LL_ISSUED">LL ISSUED</option>
          <option value="DL_ELIGIBLE">DL ELIGIBLE</option>
          <option value="DL_TEST_BOOKED">DL TEST BOOKED</option>
          <option value="DL_PASSED">DL PASSED</option>
          <option value="DL_FAILED">DL FAILED</option>
        </select>
      </div>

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
            <span>{error instanceof Error ? error.message : "Failed to load licences."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !isError && licences.length === 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="py-12 text-center text-sm text-slate-500">
            No RTO licence applications match your filters.
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && licences.length > 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Learner</th>
                  <th className="px-5 py-3">Stage</th>
                  <th className="px-5 py-3">LL / DL Eligible</th>
                  <th className="px-5 py-3">LL Expiry</th>
                  <th className="px-5 py-3">Test Car</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {licences.map((lic) => (
                  <tr key={lic.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{lic.learner_name}</p>
                      <p className="text-xs text-slate-500">
                        {lic.ll_number || "LL pending"} • {lic.rto_office}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant="outline" className={getStageBadgeClass(lic.stage)}>
                        {lic.stage.replaceAll("_", " ")}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 tabular-nums">
                      <p>Issued: {lic.ll_issue_date || "—"}</p>
                      <p>DL eligible: {lic.dl_eligible_date || "—"}</p>
                    </td>
                    <td className="px-5 py-3.5">
                      {lic.days_to_expiry !== null && lic.stage !== "DL_PASSED" ? (
                        <Badge variant="outline" className={getExpiryBadgeClass(lic.expiry_tier)}>
                          {lic.days_to_expiry <= 0 ? "EXPIRED" : `${lic.days_to_expiry}d left`}
                        </Badge>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700">
                      {lic.test_vehicle_code || lic.primary_vehicle_code || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => setSelectedLicence(lic)}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Update
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <LicenceEditModal
        licence={selectedLicence}
        vehicles={data?.vehicles || []}
        onClose={() => setSelectedLicence(null)}
      />
    </div>
  );
}

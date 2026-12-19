"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { parentApi } from "@/features/parent/api";
import { useParentChildren } from "@/features/parent/hooks/use-parent-children";
import type { ParentLicenceItem } from "@/features/parent/types";

function getStageBadgeClass(stage: string) {
  if (stage === "DL_PASSED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (stage === "DL_FAILED") return "border-red-200 bg-red-50 text-red-700";
  if (stage === "DL_TEST_BOOKED" || stage === "DL_ELIGIBLE" || stage === "LL_ISSUED") {
    return "border-blue-200 bg-blue-50 text-blue-700";
  }
  if (stage === "LL_TEST_SCHEDULED" || stage === "LL_APPLIED") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

function formatDate(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDateTime(iso: string | null) {
  if (!iso) return "—";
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

export default function ParentLicencePage() {
  const { data: childrenList } = useParentChildren();
  const [selectedChildId, setSelectedChildId] = useState("");
  const [licences, setLicences] = useState<ParentLicenceItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadLicences = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await parentApi.getLicence(selectedChildId);
      setLicences(response.data?.licences || []);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load licence status."
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedChildId]);

  useEffect(() => {
    void loadLicences();
  }, [loadLicences]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            RTO Licence
          </h1>
          <p className="text-sm text-slate-500">
            Track your child&apos;s Learner&apos;s Licence (LLR), 30-day waiting period, expiry date, and Driving Licence test details.
          </p>
        </div>

        {(childrenList?.length || 0) > 1 && (
          <select
            value={selectedChildId}
            onChange={(e) => setSelectedChildId(e.target.value)}
            aria-label="Select child"
            className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="">All Linked Children</option>
            {childrenList?.map((child) => (
              <option key={child.learner_id} value={child.learner_id}>
                {child.full_name}
              </option>
            ))}
          </select>
        )}
      </div>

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
            onClick={() => void loadLicences()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {isLoading && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="p-6 text-sm text-slate-500">
            Loading licence status...
          </CardContent>
        </Card>
      )}

      {!isLoading && !errorMessage && licences.length === 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="py-10 text-center text-sm text-slate-500">
            No RTO licence application has been started yet.
          </CardContent>
        </Card>
      )}

      {!isLoading &&
        !errorMessage &&
        licences.map((item) => {
          const isExpiringSoon =
            item.stage !== "DL_PASSED" &&
            item.days_until_ll_expiry !== null &&
            item.days_until_ll_expiry <= 30;

          return (
            <Card key={item.id} className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg text-slate-900">
                      {item.learner_name}
                    </CardTitle>
                    <CardDescription className="text-slate-500">
                      {item.rto_office}
                      {item.course_name ? ` • ${item.course_name}` : ""}
                    </CardDescription>
                  </div>
                  <Badge className={getStageBadgeClass(item.stage)}>
                    {item.stage.replaceAll("_", " ")}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {isExpiringSoon && (
                  <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
                    {item.days_until_ll_expiry !== null && item.days_until_ll_expiry < 0
                      ? "This Learner's Licence has expired. Please contact the school office."
                      : `Learner's Licence expires in ${item.days_until_ll_expiry} days.`}
                  </div>
                )}

                <div className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500">LL Application No.</p>
                    <p className="tabular-nums text-slate-900">
                      {item.ll_application_no || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">LL Number</p>
                    <p className="tabular-nums text-slate-900">{item.ll_number || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">LL Issue Date</p>
                    <p className="tabular-nums text-slate-900">
                      {formatDate(item.ll_issue_date)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      DL Eligible Date (30 days)
                    </p>
                    <p className="tabular-nums text-slate-900">
                      {formatDate(item.dl_eligible_date)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      LL Expiry Date (6 months)
                    </p>
                    <p className="tabular-nums text-slate-900">
                      {formatDate(item.ll_expiry_date)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">DL Test Date &amp; Time</p>
                    <p className="tabular-nums text-slate-900">
                      {formatDateTime(item.dl_test_date)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Test Vehicle</p>
                    <p className="text-slate-900">
                      {item.test_vehicle
                        ? `${item.test_vehicle.code} — ${item.test_vehicle.model_name}`
                        : "Not assigned"}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">DL Number</p>
                    <p className="tabular-nums text-slate-900">{item.dl_number || "—"}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-slate-500">Test Attempts</p>
                    <p className="tabular-nums text-slate-900">{item.attempt_count}</p>
                  </div>
                </div>

                {item.notes && (
                  <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
                    <span className="font-medium text-slate-900">Notes: </span>
                    {item.notes}
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Edit3, RefreshCw, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  fetchLicenceTracking,
  updateLicenceTracking,
} from "@/features/staff/api";
import type {
  LicenceStage,
  LicenceTrackingResponse,
  StaffLicenceItem,
} from "@/features/staff/types";

const LICENCE_STAGES: LicenceStage[] = [
  "DOCUMENTS_PENDING",
  "DOCUMENTS_COLLECTED",
  "LL_APPLIED",
  "LL_TEST_SCHEDULED",
  "LL_ISSUED",
  "DL_ELIGIBLE",
  "DL_TEST_BOOKED",
  "DL_PASSED",
  "DL_FAILED",
];

function getStageBadgeClass(stage: LicenceStage) {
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

function toDatetimeLocalValue(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toISOString().slice(0, 16);
}

export default function StaffLicenceTrackingPage() {
  const [stageFilter, setStageFilter] = useState("ALL");
  const [data, setData] = useState<LicenceTrackingResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Edit modal state
  const [editing, setEditing] = useState<StaffLicenceItem | null>(null);
  const [stage, setStage] = useState<LicenceStage>("DOCUMENTS_PENDING");
  const [rtoOffice, setRtoOffice] = useState("");
  const [llApplicationNo, setLlApplicationNo] = useState("");
  const [llNumber, setLlNumber] = useState("");
  const [llIssueDate, setLlIssueDate] = useState("");
  const [dlTestDate, setDlTestDate] = useState("");
  const [testVehicleId, setTestVehicleId] = useState("");
  const [dlNumber, setDlNumber] = useState("");
  const [attemptCount, setAttemptCount] = useState("0");
  const [notes, setNotes] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState("");

  const loadLicences = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await fetchLicenceTracking(stageFilter);
      setData(response.data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load licence applications."
      );
    } finally {
      setIsLoading(false);
    }
  }, [stageFilter]);

  useEffect(() => {
    void loadLicences();
  }, [loadLicences]);

  function openEditModal(item: StaffLicenceItem) {
    setEditing(item);
    setStage(item.stage);
    setRtoOffice(item.rto_office || "");
    setLlApplicationNo(item.ll_application_no || "");
    setLlNumber(item.ll_number || "");
    setLlIssueDate(item.ll_issue_date || "");
    setDlTestDate(toDatetimeLocalValue(item.dl_test_date));
    setTestVehicleId(item.test_vehicle_id || "");
    setDlNumber(item.dl_number || "");
    setAttemptCount(String(item.attempt_count ?? 0));
    setNotes(item.notes || "");
    setModalError("");
  }

  function closeModal() {
    setEditing(null);
    setModalError("");
    setIsSaving(false);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;

    setModalError("");
    setSuccessMessage("");
    setIsSaving(true);

    try {
      await updateLicenceTracking(editing.id, {
        stage,
        rto_office: rtoOffice.trim() || undefined,
        ll_application_no: llApplicationNo.trim() || null,
        ll_number: llNumber.trim() || null,
        ll_issue_date: llIssueDate.trim() || null,
        dl_test_date: dlTestDate ? new Date(dlTestDate).toISOString() : null,
        test_vehicle_id: testVehicleId || null,
        dl_number: dlNumber.trim() || null,
        attempt_count: Number(attemptCount) || 0,
        notes: notes.trim() || null,
      });

      setSuccessMessage("Licence application updated successfully.");
      closeModal();
      await loadLicences();
    } catch (error) {
      setModalError(
        error instanceof Error ? error.message : "Could not update licence application."
      );
    } finally {
      setIsSaving(false);
    }
  }

  const licences = data?.licences || [];
  const vehicles = data?.vehicles || [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Licence Tracking
        </h1>
        <p className="text-sm text-slate-500">
          Track LLR/DL stages, issue dates (auto-computes 30-day DL wait &amp; 6-month expiry), and RTO test dates.
        </p>
      </div>

      {/* Error Message */}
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

      {/* Success Message */}
      {successMessage !== "" && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {successMessage}
        </div>
      )}

      {/* Stage Filter */}
      <div className="flex items-center gap-3">
        <select
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          aria-label="Filter by licence stage"
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
        >
          <option value="ALL">All Stages</option>
          {LICENCE_STAGES.map((st) => (
            <option key={st} value={st}>
              {st.replaceAll("_", " ")}
            </option>
          ))}
        </select>

        {stageFilter !== "ALL" && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setStageFilter("ALL")}
            className="h-10 bg-white"
          >
            Clear Filter
          </Button>
        )}
      </div>

      {/* Licences Table */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">RTO Pipeline</CardTitle>
          <CardDescription className="text-slate-500">
            Click Update to change a learner&apos;s stage, LL/DL number, or test date.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading licence applications...</p>
          ) : licences.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">
              No licence applications found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Learner</th>
                    <th className="py-2 pr-4 font-medium">Stage</th>
                    <th className="py-2 pr-4 font-medium">LL Number</th>
                    <th className="py-2 pr-4 font-medium">DL Eligible</th>
                    <th className="py-2 pr-4 font-medium">LL Expiry</th>
                    <th className="py-2 pr-4 font-medium">DL Test Date</th>
                    <th className="py-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {licences.map((item) => (
                    <tr key={item.id} className="border-b border-slate-100">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900">
                          {item.learner?.user?.full_name || "Unknown"}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.learner?.user?.phone || ""} • {item.rto_office}
                        </div>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className={getStageBadgeClass(item.stage)}>
                          {item.stage.replaceAll("_", " ")}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-slate-700">
                        {item.ll_number || "—"}
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-slate-700">
                        {formatDate(item.dl_eligible_date)}
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-slate-700">
                        {formatDate(item.ll_expiry_date)}
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-slate-700">
                        {formatDate(item.dl_test_date)}
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => openEditModal(item)}
                          className="gap-1.5 bg-white"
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
          )}
        </CardContent>
      </Card>

      {/* Edit Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={closeModal}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">
                  Update Licence Application
                </h2>
                <p className="text-xs text-slate-500">
                  {editing.learner?.user?.full_name || "Learner"}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 px-6 py-5">
              {modalError !== "" && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {modalError}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <label htmlFor="lic-stage" className="block text-sm font-medium text-slate-700">
                    Stage
                  </label>
                  <select
                    id="lic-stage"
                    value={stage}
                    onChange={(e) => setStage(e.target.value as LicenceStage)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    {LICENCE_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {st.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="lic-office" className="block text-sm font-medium text-slate-700">
                    RTO Office
                  </label>
                  <input
                    id="lic-office"
                    type="text"
                    value={rtoOffice}
                    onChange={(e) => setRtoOffice(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="lic-app-no" className="block text-sm font-medium text-slate-700">
                    LL Application No.
                  </label>
                  <input
                    id="lic-app-no"
                    type="text"
                    value={llApplicationNo}
                    onChange={(e) => setLlApplicationNo(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="lic-ll-no" className="block text-sm font-medium text-slate-700">
                    LL Number
                  </label>
                  <input
                    id="lic-ll-no"
                    type="text"
                    value={llNumber}
                    onChange={(e) => setLlNumber(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="lic-issue" className="block text-sm font-medium text-slate-700">
                    LL Issue Date
                  </label>
                  <input
                    id="lic-issue"
                    type="date"
                    value={llIssueDate}
                    onChange={(e) => setLlIssueDate(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="lic-test-date" className="block text-sm font-medium text-slate-700">
                    DL Test Date &amp; Time
                  </label>
                  <input
                    id="lic-test-date"
                    type="datetime-local"
                    value={dlTestDate}
                    onChange={(e) => setDlTestDate(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="lic-vehicle" className="block text-sm font-medium text-slate-700">
                    Test Vehicle
                  </label>
                  <select
                    id="lic-vehicle"
                    value={testVehicleId}
                    onChange={(e) => setTestVehicleId(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  >
                    <option value="">Not assigned</option>
                    {vehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.code} — {v.model_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label htmlFor="lic-dl-no" className="block text-sm font-medium text-slate-700">
                    DL Number
                  </label>
                  <input
                    id="lic-dl-no"
                    type="text"
                    value={dlNumber}
                    onChange={(e) => setDlNumber(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="lic-attempts" className="block text-sm font-medium text-slate-700">
                    Attempt Count
                  </label>
                  <input
                    id="lic-attempts"
                    type="number"
                    min={0}
                    value={attemptCount}
                    onChange={(e) => setAttemptCount(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="lic-notes" className="block text-sm font-medium text-slate-700">
                  Notes
                </label>
                <textarea
                  id="lic-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeModal}
                  disabled={isSaving}
                  className="bg-white"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={isSaving}
                  className="bg-blue-600 text-white hover:bg-blue-700"
                >
                  {isSaving ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

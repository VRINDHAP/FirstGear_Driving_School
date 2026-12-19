"use client";

import { useEffect, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUpdateAdminLicence } from "@/features/admin/hooks/use-admin-licences";
import type {
  AdminLicenceItem,
  AdminVehicleOption,
  LicenceStage,
} from "@/features/admin/types";

interface LicenceEditModalProps {
  licence: AdminLicenceItem | null;
  vehicles: AdminVehicleOption[];
  onClose: () => void;
}

const STAGES: LicenceStage[] = [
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

function toDateTimeLocal(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function LicenceEditModal({ licence, vehicles, onClose }: LicenceEditModalProps) {
  const [stage, setStage] = useState<LicenceStage>("DOCUMENTS_PENDING");
  const [llNumber, setLlNumber] = useState("");
  const [llIssueDate, setLlIssueDate] = useState("");
  const [dlTestDate, setDlTestDate] = useState("");
  const [testVehicleId, setTestVehicleId] = useState("");
  const [dlNumber, setDlNumber] = useState("");
  const [notes, setNotes] = useState("");

  const updateMutation = useUpdateAdminLicence();

  useEffect(() => {
    if (!licence) return;
    setStage(licence.stage);
    setLlNumber(licence.ll_number || "");
    setLlIssueDate(licence.ll_issue_date || "");
    setDlTestDate(toDateTimeLocal(licence.dl_test_date));
    setTestVehicleId(licence.test_vehicle_id || licence.primary_vehicle_id || "");
    setDlNumber(licence.dl_number || "");
    setNotes(licence.notes || "");
  }, [licence]);

  if (!licence) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateMutation.mutate(
      {
        licenceId: licence.id,
        payload: {
          stage,
          ll_number: llNumber.trim() || null,
          ll_issue_date: llIssueDate || null,
          dl_test_date: dlTestDate ? new Date(dlTestDate).toISOString() : null,
          test_vehicle_id: testVehicleId || null,
          dl_number: dlNumber.trim() || null,
          notes: notes.trim() || null,
        },
      },
      { onSuccess: () => onClose() }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Update RTO licence"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Update RTO — {licence.learner_name}
            </h2>
            <p className="text-xs text-slate-500">
              LL issue date auto-calculates +30d DL eligibility and +6m expiry.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <label className="block space-y-1 text-xs font-medium text-slate-600">
            RTO Stage
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value as LicenceStage)}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900"
            >
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {s.replaceAll("_", " ")}
                </option>
              ))}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-medium text-slate-600">
              LL Number
              <input
                value={llNumber}
                onChange={(e) => setLlNumber(e.target.value)}
                placeholder="MH12-LL-2026-001"
                className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600">
              LL Issue Date
              <input
                type="date"
                value={llIssueDate}
                onChange={(e) => setLlIssueDate(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
              />
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-medium text-slate-600">
              DL Test Date (≥30d after LL)
              <input
                type="datetime-local"
                value={dlTestDate}
                onChange={(e) => setDlTestDate(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Test-Day Vehicle
              <select
                value={testVehicleId}
                onChange={(e) => setTestVehicleId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900"
              >
                <option value="">Not reserved</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.code} — {v.model_name}
                    {v.id === licence.primary_vehicle_id ? " (Practised Car)" : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block space-y-1 text-xs font-medium text-slate-600">
            DL Number (after passing)
            <input
              value={dlNumber}
              onChange={(e) => setDlNumber(e.target.value)}
              placeholder="MH12-DL-..."
              className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
            />
          </label>

          <label className="block space-y-1 text-xs font-medium text-slate-600">
            Notes
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900"
            />
          </label>

          {updateMutation.isError && (
            <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {updateMutation.error instanceof Error
                  ? updateMutation.error.message
                  : "Failed to update licence."}
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={updateMutation.isPending}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {updateMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

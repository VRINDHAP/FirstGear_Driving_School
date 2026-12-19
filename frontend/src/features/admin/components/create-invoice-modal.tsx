"use client";

import { useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCreateAdminInvoice } from "@/features/admin/hooks/use-admin-payments";
import type { AdminInvoiceLearnerOption } from "@/features/admin/types";
import { formatINR } from "@/lib/utils";

interface CreateInvoiceModalProps {
  open: boolean;
  learners: AdminInvoiceLearnerOption[];
  onClose: () => void;
}

export function CreateInvoiceModal({ open, learners, onClose }: CreateInvoiceModalProps) {
  const [learnerId, setLearnerId] = useState("");
  const [enrollmentId, setEnrollmentId] = useState<string | null>(null);
  const [schoolFee, setSchoolFee] = useState("");
  const [govtRtoFee, setGovtRtoFee] = useState("0");
  const [dueDate, setDueDate] = useState("");

  const createMutation = useCreateAdminInvoice();

  if (!open) return null;

  const base = Number(schoolFee || 0);
  const rto = Number(govtRtoFee || 0);
  const cgst = Number((base * 0.09).toFixed(2));
  const sgst = Number((base * 0.09).toFixed(2));
  const total = Number((base + cgst + sgst + rto).toFixed(2));

  const handleLearnerChange = (id: string) => {
    setLearnerId(id);
    const chosen = learners.find((l) => l.id === id);
    if (chosen) {
      setEnrollmentId(chosen.active_enrollment_id);
      if (chosen.default_school_fee > 0) setSchoolFee(String(chosen.default_school_fee));
      setGovtRtoFee(String(chosen.default_govt_rto_fee || 0));
    } else {
      setEnrollmentId(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!learnerId) return;
    createMutation.mutate(
      {
        learner_id: learnerId,
        enrollment_id: enrollmentId,
        school_fee: base,
        govt_rto_fee: rto,
        due_date: dueDate || null,
      },
      {
        onSuccess: () => {
          setLearnerId("");
          setEnrollmentId(null);
          setSchoolFee("");
          setGovtRtoFee("0");
          setDueDate("");
          onClose();
        },
      }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Create GST invoice"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Generate GST Invoice</h2>
            <p className="text-xs text-slate-500">
              18% GST (9% CGST + 9% SGST) applies only to school fee; RTO fee is 0%.
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <label className="block space-y-1 text-xs font-medium text-slate-600">
            Learner
            <select
              required
              value={learnerId}
              onChange={(e) => handleLearnerChange(e.target.value)}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900"
            >
              <option value="">Select learner...</option>
              {learners.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.full_name} {l.phone ? `(${l.phone})` : ""}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-medium text-slate-600">
              School Fee (₹, taxable)
              <input
                required
                type="number"
                min="0"
                step="0.01"
                value={schoolFee}
                onChange={(e) => setSchoolFee(e.target.value)}
                placeholder="7500"
                className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Govt RTO Fee (₹, 0% GST)
              <input
                type="number"
                min="0"
                step="0.01"
                value={govtRtoFee}
                onChange={(e) => setGovtRtoFee(e.target.value)}
                placeholder="0"
                className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs font-medium text-slate-600">
            Due Date (optional)
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
            />
          </label>

          <div className="space-y-1 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>School Fee</span>
              <span className="tabular-nums">{formatINR(base)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>CGST (9%)</span>
              <span className="tabular-nums">{formatINR(cgst)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>SGST (9%)</span>
              <span className="tabular-nums">{formatINR(sgst)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Govt RTO Fee (0% GST)</span>
              <span className="tabular-nums">{formatINR(rto)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold text-slate-900">
              <span>Total Amount</span>
              <span className="tabular-nums">{formatINR(total)}</span>
            </div>
          </div>

          {createMutation.isError && (
            <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {createMutation.error instanceof Error
                  ? createMutation.error.message
                  : "Failed to create invoice."}
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={createMutation.isPending}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {createMutation.isPending ? "Creating..." : "Create Invoice"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

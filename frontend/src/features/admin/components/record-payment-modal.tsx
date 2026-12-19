"use client";

import { useEffect, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useRecordAdminPayment } from "@/features/admin/hooks/use-admin-payments";
import type { AdminInvoiceItem, PaymentMethod } from "@/features/admin/types";
import { formatINR } from "@/lib/utils";

interface RecordPaymentModalProps {
  invoice: AdminInvoiceItem | null;
  onClose: () => void;
}

export function RecordPaymentModal({ invoice, onClose }: RecordPaymentModalProps) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [referenceNo, setReferenceNo] = useState("");

  const payMutation = useRecordAdminPayment();

  useEffect(() => {
    if (!invoice) return;
    setAmount(String(invoice.balance_due));
    setMethod("UPI");
    setReferenceNo("");
  }, [invoice]);

  if (!invoice) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    payMutation.mutate(
      {
        invoiceId: invoice.id,
        payload: {
          amount: Number(amount || 0),
          method,
          reference_no: referenceNo.trim() || undefined,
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
      aria-label="Record payment"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Record Payment — {invoice.invoice_number}
            </h2>
            <p className="text-xs text-slate-500">
              {invoice.learner_name} • Balance due: {formatINR(invoice.balance_due)}
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <label className="block space-y-1 text-xs font-medium text-slate-600">
            Amount Received (₹)
            <input
              required
              type="number"
              min="1"
              max={invoice.balance_due}
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
            />
          </label>

          <label className="block space-y-1 text-xs font-medium text-slate-600">
            Payment Mode
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900"
            >
              <option value="UPI">UPI</option>
              <option value="CASH">CASH</option>
              <option value="CARD">CARD</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs font-medium text-slate-600">
            Reference No. (optional)
            <input
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="UTR / Receipt / Last 4 digits"
              className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
            />
          </label>

          {payMutation.isError && (
            <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {payMutation.error instanceof Error
                  ? payMutation.error.message
                  : "Failed to record payment."}
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={payMutation.isPending}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {payMutation.isPending ? "Saving..." : "Record Payment"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

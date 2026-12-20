"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, CreditCard, X } from "lucide-react";
import { learnerApi } from "@/features/learner/api";
import { cn } from "@/lib/utils";

export interface LearnerPayTarget {
  invoiceId?: string;
  invoiceNumber?: string;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
}

interface LearnerPayModalProps {
  open: boolean;
  target: LearnerPayTarget | null;
  onClose: () => void;
  onSuccess?: (result: { amount: number; status: string; balanceDue: number }) => void;
}

function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

export function LearnerPayModal({ open, target, onClose, onSuccess }: LearnerPayModalProps) {
  const queryClient = useQueryClient();

  const [mode, setMode] = useState<"FULL" | "PARTIAL">("PARTIAL");
  const [amountInput, setAmountInput] = useState("");
  const [method, setMethod] = useState<"UPI" | "CARD" | "CASH">("UPI");
  const [referenceNo, setReferenceNo] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const totalAmount = Number(target?.totalAmount || 0);
  const amountPaid = Number(target?.amountPaid || 0);
  const balanceDue = Math.max(0, Number(target?.balanceDue || 0));

  const minPartial =
    amountPaid <= 0.01
      ? Number(Math.min(balanceDue, totalAmount * 0.5).toFixed(2))
      : Number(Math.min(balanceDue, 100).toFixed(2));

  useEffect(() => {
    if (!open || !target) return;
    setMode(balanceDue <= minPartial ? "FULL" : "PARTIAL");
    setAmountInput(String(minPartial));
    setMethod("UPI");
    setReferenceNo("");
    setLocalError(null);
  }, [open, target, balanceDue, minPartial]);

  const payMutation = useMutation({
    mutationFn: async () => {
      const parsedAmount = mode === "FULL" ? balanceDue : Number(amountInput);
      const res = await learnerApi.payInvoice({
        invoice_id: target?.invoiceId,
        mode,
        amount: parsedAmount,
        method,
        reference_no: referenceNo.trim() || undefined,
      });
      return res.data;
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["learner", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["learner", "payments"] });
      void queryClient.invalidateQueries({ queryKey: ["scheduling", "slots"] });
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
      void queryClient.invalidateQueries({ queryKey: ["payments"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dues"] });
      void queryClient.invalidateQueries({ queryKey: ["staff", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["staff", "payments"] });
      void queryClient.invalidateQueries({ queryKey: ["parent", "payments"] });
      onSuccess?.({
        amount: data.payment.amount,
        status: data.invoice.status,
        balanceDue: data.invoice.balance_due,
      });
      onClose();
    },
  });

  if (!open || !target) return null;

  const numericPartial = Number(amountInput || 0);
  const chargeAmount = mode === "FULL" ? balanceDue : numericPartial;
  const remainingPreview = Math.max(0, Number((balanceDue - (Number.isFinite(chargeAmount) ? chargeAmount : 0)).toFixed(2)));

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);

    if (mode === "PARTIAL") {
      if (!Number.isFinite(numericPartial) || numericPartial <= 0) {
        setLocalError("Enter a valid payment amount.");
        return;
      }
      if (numericPartial + 0.01 < minPartial) {
        setLocalError(
          amountPaid <= 0.01
            ? `Minimum first partial payment is 50% (${formatINR(minPartial)}).`
            : `Minimum follow-up installment is ${formatINR(minPartial)}.`
        );
        return;
      }
      if (numericPartial > balanceDue + 0.01) {
        setLocalError(`Amount cannot exceed your balance of ${formatINR(balanceDue)}.`);
        return;
      }
    }

    payMutation.mutate();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Make a course payment"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
        {/* Monochrome Header */}
        <div className="flex items-center justify-between bg-zinc-950 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <CreditCard className="h-4 w-4 text-zinc-300" />
            <div>
              <h2 className="text-sm font-bold leading-none">Pay Course Fee</h2>
              <p className="mt-1 text-[11px] text-zinc-400">
                {target.invoiceNumber ? `Invoice ${target.invoiceNumber}` : "Course fee balance"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Balance Snapshot */}
          <div className="grid grid-cols-3 gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-center text-xs">
            <div>
              <p className="text-[10px] font-medium uppercase text-zinc-500">Total</p>
              <p className="mt-0.5 font-bold tabular-nums text-zinc-950">
                {formatINR(totalAmount)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium uppercase text-zinc-500">Paid</p>
              <p className="mt-0.5 font-bold tabular-nums text-emerald-700">
                {formatINR(amountPaid)}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-medium uppercase text-zinc-500">Due</p>
              <p className="mt-0.5 font-bold tabular-nums text-zinc-950">
                {formatINR(balanceDue)}
              </p>
            </div>
          </div>

          {/* Payment Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("PARTIAL");
                setAmountInput(String(minPartial));
                setLocalError(null);
              }}
              className={cn(
                "fg-press rounded-lg py-2 text-xs font-semibold transition-colors",
                mode === "PARTIAL"
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              )}
            >
              Partial Payment
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("FULL");
                setLocalError(null);
              }}
              className={cn(
                "fg-press rounded-lg py-2 text-xs font-semibold transition-colors",
                mode === "FULL"
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              )}
            >
              Full Payment ({formatINR(balanceDue)})
            </button>
          </div>

          {/* Amount Input */}
          {mode === "PARTIAL" ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="pay-amount" className="font-semibold text-zinc-700">
                  Amount to Pay (₹)
                </label>
                <span className="text-[11px] text-zinc-500">
                  Min: <strong className="tabular-nums text-zinc-900">{formatINR(minPartial)}</strong>
                </span>
              </div>
              <input
                id="pay-amount"
                type="number"
                step="0.01"
                min={minPartial}
                max={balanceDue}
                required
                value={amountInput}
                onChange={(e) => {
                  setAmountInput(e.target.value);
                  setLocalError(null);
                }}
                className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm font-semibold tabular-nums text-zinc-950 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
              />
              <p className="text-[11px] text-zinc-500">
                {amountPaid <= 0.01
                  ? "First partial payment requires at least 50% of the total course fee."
                  : "Pay any amount from ₹100 up to your remaining balance."}
              </p>
            </div>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>
                Pays off your exact remaining balance of{" "}
                <strong className="tabular-nums">{formatINR(balanceDue)}</strong> and unlocks full access.
              </span>
            </div>
          )}

          {/* Method Picker */}
          <div className="grid grid-cols-3 gap-2">
            {(["UPI", "CARD", "CASH"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={cn(
                  "fg-press rounded-lg border py-2 text-xs font-semibold transition-colors",
                  method === m
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                )}
              >
                {m}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <label htmlFor="pay-ref" className="text-xs font-semibold text-zinc-700">
              Reference / UTR No. <span className="font-normal text-zinc-400">(optional)</span>
            </label>
            <input
              id="pay-ref"
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="Leave blank to auto-generate receipt ref"
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
            />
          </div>

          {/* Live Remaining Preview */}
          <div className="flex items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs">
            <span className="text-zinc-600">Balance after this payment</span>
            <span className="font-bold tabular-nums text-zinc-950">
              {formatINR(remainingPreview)}
            </span>
          </div>

          {(localError || payMutation.isError) && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{localError ?? payMutation.error?.message}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={payMutation.isPending}
            className="fg-press h-11 w-full rounded-lg bg-zinc-950 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            {payMutation.isPending
              ? "Processing Payment..."
              : `Pay ${formatINR(Number.isFinite(chargeAmount) && chargeAmount > 0 ? chargeAmount : 0)}`}
          </button>
        </form>
      </div>
    </div>
  );
}

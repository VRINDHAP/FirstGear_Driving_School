"use client";

import { useState } from "react";
import { CheckCircle2, CreditCard, Download } from "lucide-react";
import {
  LearnerPayModal,
  type LearnerPayTarget,
} from "@/features/learner/components/learner-pay-modal";
import { useLearnerPayments } from "@/features/learner/hooks/use-learner-payments";
import { downloadInvoicePdf } from "@/lib/download-pdf";

function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function statusBadgeClass(status: string) {
  if (status === "PAID") return "bg-emerald-50 text-emerald-700";
  if (status === "PARTIAL") return "bg-amber-50 text-amber-700";
  return "bg-red-50 text-red-700";
}

export default function LearnerPaymentsPage() {
  const { data: invoices, isLoading, isError, refetch } = useLearnerPayments();
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [payTarget, setPayTarget] = useState<LearnerPayTarget | null>(null);
  const [paySuccessMsg, setPaySuccessMsg] = useState<string | null>(null);

  const handleDownloadPdf = async (id: string, invoiceNumber: string) => {
    setPdfError(null);
    setDownloadingId(id);
    try {
      await downloadInvoicePdf(id, invoiceNumber);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Could not download PDF.");
    } finally {
      setDownloadingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="h-40 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <p className="font-medium">Could not load your invoices.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-2 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">
            Payments &amp; GST Invoices
          </h1>
          <p className="text-sm text-zinc-500">
            Download standard GST tax invoice PDFs separating school fees (18% GST) from govt RTO fees (0% GST).
          </p>
        </div>
        {invoices && invoices.length > 0 && (
          <button
            type="button"
            disabled={downloadingId === invoices[0].id}
            onClick={() => void handleDownloadPdf(invoices[0].id, invoices[0].invoice_number)}
            className="fg-press inline-flex items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {downloadingId === invoices[0].id ? "Generating PDF..." : "Download Latest PDF"}
          </button>
        )}
      </div>

      {paySuccessMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{paySuccessMsg}</span>
        </div>
      )}

      {pdfError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700 print:hidden">
          {pdfError}
        </div>
      )}

      {!invoices || invoices.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">No invoices found yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {invoices.map((inv) => (
            <div
              key={inv.id}
              className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Invoice {inv.invoice_number}
                  </h2>
                  {inv.due_date && (
                    <p className="text-xs text-slate-500">
                      Due: {new Date(inv.due_date).toLocaleDateString("en-IN")}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadgeClass(
                      inv.status
                    )}`}
                  >
                    {inv.status}
                  </span>
                  {inv.status !== "PAID" && Number(inv.balance_due) > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setPayTarget({
                          invoiceId: inv.id,
                          invoiceNumber: inv.invoice_number,
                          totalAmount: Number(inv.total_amount),
                          amountPaid: Number(inv.amount_paid),
                          balanceDue: Number(inv.balance_due),
                        })
                      }
                      className="fg-press inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:border-zinc-950 print:hidden"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      Pay Now
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={downloadingId === inv.id}
                    onClick={() => void handleDownloadPdf(inv.id, inv.invoice_number)}
                    className="fg-press inline-flex items-center gap-1.5 rounded-lg border border-zinc-950 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-60 print:hidden"
                  >
                    <Download className="h-3.5 w-3.5" />
                    {downloadingId === inv.id ? "Generating..." : "Download GST PDF"}
                  </button>
                </div>
              </div>

              <dl className="grid grid-cols-2 gap-3 border-y border-slate-100 py-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-slate-500">School Fee</dt>
                  <dd className="font-medium tabular-nums text-slate-900">
                    {formatINR(inv.school_fee)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">CGST (9%)</dt>
                  <dd className="font-medium tabular-nums text-slate-900">
                    {formatINR(inv.cgst_amount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">SGST (9%)</dt>
                  <dd className="font-medium tabular-nums text-slate-900">
                    {formatINR(inv.sgst_amount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Govt RTO Fee (0% GST)</dt>
                  <dd className="font-medium tabular-nums text-slate-900">
                    {formatINR(inv.govt_rto_fee)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Total Amount</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">
                    {formatINR(inv.total_amount)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Balance Due</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">
                    {formatINR(inv.balance_due)}
                  </dd>
                </div>
              </dl>

              {inv.payments && inv.payments.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500">
                    Installments Paid
                  </p>
                  {inv.payments.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between text-xs text-slate-700"
                    >
                      <span>
                        {p.method}
                        {p.reference_no ? ` · Ref: ${p.reference_no}` : ""}
                      </span>
                      <span className="font-medium tabular-nums">
                        {formatINR(p.amount)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <LearnerPayModal
        open={Boolean(payTarget)}
        target={payTarget}
        onClose={() => setPayTarget(null)}
        onSuccess={({ amount, status, balanceDue }) => {
          setPaySuccessMsg(
            status === "PAID"
              ? `Payment of ${formatINR(amount)} recorded! Invoice is now paid in full.`
              : `Partial payment of ${formatINR(amount)} recorded. Remaining balance: ${formatINR(
                  balanceDue
                )}.`
          );
        }}
      />
    </div>
  );
}

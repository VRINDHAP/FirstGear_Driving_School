"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, FileDown, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { fetchPayments, recordPayment } from "@/features/staff/api";
import type {
  InvoiceStatus,
  PaymentMethod,
  PaymentsOverview,
} from "@/features/staff/types";
import { downloadInvoicePdf } from "@/lib/download-pdf";
import { formatINR } from "@/lib/utils";

function getInvoiceBadgeClass(status: InvoiceStatus) {
  if (status === "PAID") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "PARTIAL") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-red-200 bg-red-50 text-red-700";
}

function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function StaffPaymentsPage() {
  // Filters
  const [learnerFilter, setLearnerFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Data state
  const [data, setData] = useState<PaymentsOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  async function handleDownloadPdf(id: string, invoiceNumber: string) {
    setErrorMessage("");
    setDownloadingId(id);
    try {
      await downloadInvoicePdf(id, invoiceNumber);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to download PDF.");
    } finally {
      setDownloadingId(null);
    }
  }

  // Record payment form state
  const [invoiceId, setInvoiceId] = useState("");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("UPI");
  const [referenceNo, setReferenceNo] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const loadPayments = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await fetchPayments({
        learner_id: learnerFilter,
        status: statusFilter,
      });
      setData(response.data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load payments."
      );
    } finally {
      setIsLoading(false);
    }
  }, [learnerFilter, statusFilter]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const invoices = data?.invoices || [];
  const payments = data?.payments || [];
  const learners = data?.learners || [];
  const openInvoices = invoices.filter((inv) => Number(inv.balance_due) > 0);

  function handleInvoiceChange(nextInvoiceId: string) {
    setInvoiceId(nextInvoiceId);
    const inv = openInvoices.find((i) => i.id === nextInvoiceId);
    if (inv) {
      setAmount(String(inv.balance_due));
    }
  }

  async function handleRecordPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    const numericAmount = Number(amount);
    if (!invoiceId) {
      setErrorMessage("Please select an invoice.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setErrorMessage("Please enter a valid payment amount greater than 0.");
      return;
    }

    setIsSaving(true);
    try {
      await recordPayment({
        invoice_id: invoiceId,
        amount: numericAmount,
        method,
        reference_no: referenceNo.trim() || undefined,
      });

      setInvoiceId("");
      setAmount("");
      setReferenceNo("");
      setSuccessMessage("Payment recorded successfully.");
      await loadPayments();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not record payment."
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Payments
        </h1>
        <p className="text-sm text-slate-500">
          Track GST-split invoices and record walk-in Cash, Card, or UPI installment payments.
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
            onClick={() => void loadPayments()}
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

      {/* Record Payment Form */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Record New Payment</CardTitle>
          <CardDescription className="text-slate-500">
            Select an unpaid or partial invoice and enter the amount received.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleRecordPayment} className="max-w-3xl space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1 lg:col-span-2">
                <label htmlFor="pay-invoice" className="block text-sm font-medium text-slate-700">
                  Invoice *
                </label>
                <select
                  id="pay-invoice"
                  value={invoiceId}
                  onChange={(e) => handleInvoiceChange(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Select open invoice...</option>
                  {openInvoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoice_number} — {inv.learner?.user?.full_name || "Learner"} (Due{" "}
                      {formatINR(inv.balance_due)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="pay-amount" className="block text-sm font-medium text-slate-700">
                  Amount (₹) *
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g., 2500"
                  className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="pay-method" className="block text-sm font-medium text-slate-700">
                  Method *
                </label>
                <select
                  id="pay-method"
                  value={method}
                  onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-end gap-4">
              <div className="w-full max-w-sm space-y-1">
                <label htmlFor="pay-ref" className="block text-sm font-medium text-slate-700">
                  Reference No. (optional)
                </label>
                <input
                  id="pay-ref"
                  type="text"
                  value={referenceNo}
                  onChange={(e) => setReferenceNo(e.target.value)}
                  placeholder="UPI transaction ID or receipt no."
                  className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              <Button
                type="submit"
                disabled={isSaving}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {isSaving ? "Recording..." : "Record Payment"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <select
          value={learnerFilter}
          onChange={(e) => setLearnerFilter(e.target.value)}
          aria-label="Filter invoices by learner"
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
        >
          <option value="">All Learners</option>
          {learners.map((learner) => (
            <option key={learner.id} value={learner.id}>
              {learner.full_name} ({learner.phone})
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter invoices by status"
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="UNPAID">Unpaid</option>
          <option value="PARTIAL">Partial</option>
          <option value="PAID">Paid</option>
        </select>

        {(learnerFilter !== "" || statusFilter !== "ALL") && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setLearnerFilter("");
              setStatusFilter("ALL");
            }}
            className="h-10 bg-white"
          >
            Clear Filters
          </Button>
        )}
      </div>

      {/* Invoices Table */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Invoices</CardTitle>
          <CardDescription className="text-slate-500">
            School fee attracts 18% GST (9% CGST + 9% SGST); Govt RTO fee is 0% GST pass-through.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading invoices...</p>
          ) : invoices.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No invoices found.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Invoice #</th>
                    <th className="py-2 pr-4 font-medium">Learner</th>
                    <th className="py-2 pr-4 text-right font-medium">School Fee</th>
                    <th className="py-2 pr-4 text-right font-medium">GST (18%)</th>
                    <th className="py-2 pr-4 text-right font-medium">RTO Fee</th>
                    <th className="py-2 pr-4 text-right font-medium">Total</th>
                    <th className="py-2 pr-4 text-right font-medium">Paid</th>
                    <th className="py-2 pr-4 text-right font-medium">Due</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 text-right font-medium">Invoice PDF</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => {
                    const gst = Number(inv.cgst_amount || 0) + Number(inv.sgst_amount || 0);
                    return (
                      <tr key={inv.id} className="border-b border-slate-100">
                        <td className="py-3 pr-4 font-medium tabular-nums text-slate-900">
                          {inv.invoice_number}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">
                            {inv.learner?.user?.full_name || "Unknown"}
                          </div>
                          <div className="text-xs text-slate-500">
                            {inv.enrollment?.course?.name || ""}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums text-slate-700">
                          {formatINR(inv.school_fee)}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums text-slate-700">
                          {formatINR(gst)}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums text-slate-700">
                          {formatINR(inv.govt_rto_fee)}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums font-medium text-slate-900">
                          {formatINR(inv.total_amount)}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums text-emerald-700">
                          {formatINR(inv.amount_paid)}
                        </td>
                        <td className="py-3 pr-4 text-right tabular-nums font-medium text-slate-900">
                          {formatINR(inv.balance_due)}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge className={getInvoiceBadgeClass(inv.status)}>
                            {inv.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={downloadingId === inv.id}
                            onClick={() => void handleDownloadPdf(inv.id, inv.invoice_number)}
                            className="gap-1 bg-white"
                          >
                            <FileDown className="h-3.5 w-3.5" />
                            {downloadingId === inv.id ? "..." : "PDF"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Payments History */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Recent Payments</CardTitle>
          <CardDescription className="text-slate-500">
            All recorded payment receipts ordered from newest to oldest.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading payments...</p>
          ) : payments.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No payments recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Paid At</th>
                    <th className="py-2 pr-4 font-medium">Invoice #</th>
                    <th className="py-2 pr-4 font-medium">Learner</th>
                    <th className="py-2 pr-4 font-medium">Method</th>
                    <th className="py-2 pr-4 font-medium">Reference</th>
                    <th className="py-2 text-right font-medium">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment.id} className="border-b border-slate-100">
                      <td className="py-3 pr-4 tabular-nums text-slate-700">
                        {formatDateTime(payment.paid_at)}
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-slate-700">
                        {payment.invoice_number || "—"}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {payment.learner_name || "Unknown"}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className="border-slate-200 bg-slate-100 text-slate-700">
                          {payment.method}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        {payment.reference_no || "—"}
                      </td>
                      <td className="py-3 text-right tabular-nums font-medium text-emerald-700">
                        {formatINR(payment.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

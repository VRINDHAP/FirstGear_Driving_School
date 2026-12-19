"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, FileDown, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { parentApi } from "@/features/parent/api";
import { useParentChildren } from "@/features/parent/hooks/use-parent-children";
import type { ParentPaymentsResponse } from "@/features/parent/types";
import { downloadInvoicePdf } from "@/lib/download-pdf";
import { formatINR } from "@/lib/utils";

function getInvoiceBadgeClass(status: string) {
  if (status === "PAID") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "PARTIAL") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-red-200 bg-red-50 text-red-700";
}

function formatDateTime(iso: string) {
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

export default function ParentPaymentsPage() {
  const { data: childrenList } = useParentChildren();
  const [selectedChildId, setSelectedChildId] = useState("");
  const [data, setData] = useState<ParentPaymentsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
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

  const loadPayments = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await parentApi.getPayments(selectedChildId);
      setData(response.data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load payment details."
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedChildId]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const summary = data?.summary || { total_invoiced: 0, total_paid: 0, balance_due: 0 };
  const invoices = data?.invoices || [];
  const payments = data?.payments || [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Payments &amp; Receipts
          </h1>
          <p className="text-sm text-slate-500">
            Transparent GST fee breakdown (18% GST on school fee, 0% GST on government RTO fee) and payment history.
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
            onClick={() => void loadPayments()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {/* Fee Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Total Billed</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-slate-900">
              {isLoading ? "..." : formatINR(summary.total_invoiced)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Total Paid</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-emerald-700">
              {isLoading ? "..." : formatINR(summary.total_paid)}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardDescription className="text-slate-500">Pending Balance</CardDescription>
            <CardTitle className="text-2xl tabular-nums text-amber-700">
              {isLoading ? "..." : formatINR(summary.balance_due)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Invoices Table */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Invoices</CardTitle>
          <CardDescription className="text-slate-500">
            CGST (9%) and SGST (9%) apply only to the school fee; government RTO fee is pass-through (0% GST).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading invoices...</p>
          ) : invoices.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No invoices available yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Invoice #</th>
                    <th className="py-2 pr-4 font-medium">Learner</th>
                    <th className="py-2 pr-4 text-right font-medium">School Fee</th>
                    <th className="py-2 pr-4 text-right font-medium">CGST + SGST</th>
                    <th className="py-2 pr-4 text-right font-medium">RTO Fee</th>
                    <th className="py-2 pr-4 text-right font-medium">Total</th>
                    <th className="py-2 pr-4 text-right font-medium">Paid</th>
                    <th className="py-2 pr-4 text-right font-medium">Due</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 text-right font-medium">PDF</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="border-b border-slate-100">
                      <td className="py-3 pr-4 font-medium tabular-nums text-slate-900">
                        {inv.invoice_number}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900">{inv.learner_name}</div>
                        <div className="text-xs text-slate-500">{inv.course_name || ""}</div>
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums text-slate-700">
                        {formatINR(inv.school_fee)}
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums text-slate-700">
                        {formatINR(inv.cgst_amount + inv.sgst_amount)}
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
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment History Table */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Payment History</CardTitle>
          <CardDescription className="text-slate-500">
            All recorded fee receipts ordered newest first.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading payment history...</p>
          ) : payments.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No payments have been recorded yet.</p>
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
                        {payment.invoice_number}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {payment.learner_name}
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

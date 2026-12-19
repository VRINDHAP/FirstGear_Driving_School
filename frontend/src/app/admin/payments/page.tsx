"use client";

import { useState } from "react";
import { AlertCircle, FileDown, Plus, Receipt, RefreshCw, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateInvoiceModal } from "@/features/admin/components/create-invoice-modal";
import { RecordPaymentModal } from "@/features/admin/components/record-payment-modal";
import { useAdminInvoices } from "@/features/admin/hooks/use-admin-payments";
import type { AdminInvoiceItem, InvoiceStatus } from "@/features/admin/types";
import { downloadInvoicePdf } from "@/lib/download-pdf";
import { formatINR } from "@/lib/utils";

function getInvoiceBadgeClass(status: InvoiceStatus): string {
  if (status === "PAID") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "PARTIAL") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-red-200 bg-red-50 text-red-700";
}

export default function AdminPaymentsPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | "all">("all");
  const [createOpen, setCreateOpen] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<AdminInvoiceItem | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState("");

  async function handleDownloadPdf(id: string, invoiceNumber: string) {
    setPdfError("");
    setDownloadingId(id);
    try {
      await downloadInvoicePdf(id, invoiceNumber);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Failed to download PDF.");
    } finally {
      setDownloadingId(null);
    }
  }

  const { data, isLoading, isError, error, refetch } = useAdminInvoices({
    status: statusFilter,
    search,
  });

  const invoices = data?.invoices ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            GST Billing, Installments &amp; Dues
          </h1>
          <p className="text-sm text-slate-500">
            18% GST (9% CGST + 9% SGST) on school fee; 0% GST pass-through on govt RTO fees.
          </p>
        </div>
        <Button
          onClick={() => setCreateOpen(true)}
          className="gap-1.5 bg-blue-600 text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Create Invoice
        </Button>
      </div>

      {data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                Total Billed
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                {formatINR(data.summary.total_billed_inr)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                Total Collected
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-emerald-700">
                {formatINR(data.summary.total_collected_inr)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                Outstanding Dues
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-red-700">
                {formatINR(data.summary.total_dues_inr)}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                GST Collected (18%)
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                {formatINR(data.summary.total_gst_inr)}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoice #, learner, or phone..."
            className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>

        <select
          aria-label="Filter by invoice status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as InvoiceStatus | "all")}
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="UNPAID">UNPAID</option>
          <option value="PARTIAL">PARTIAL</option>
          <option value="PAID">PAID</option>
        </select>
      </div>

      {pdfError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{pdfError}</span>
        </div>
      )}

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
            <span>{error instanceof Error ? error.message : "Failed to load invoices."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !isError && invoices.length === 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Receipt className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">No invoices found</p>
            <p className="text-xs text-slate-500">
              Click Create Invoice to generate a GST-split bill.
            </p>
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && invoices.length > 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Invoice</th>
                  <th className="px-5 py-3 text-right">School + GST</th>
                  <th className="px-5 py-3 text-right">RTO (0%)</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3 text-right">Due</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => {
                  const gstTotal = inv.cgst_amount + inv.sgst_amount;
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{inv.invoice_number}</p>
                        <p className="text-xs text-slate-500">
                          {inv.learner_name} • {inv.payments.length} payment(s)
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">
                        <p>{formatINR(inv.school_fee + gstTotal)}</p>
                        <p className="text-xs text-slate-500">GST {formatINR(gstTotal)}</p>
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">
                        {formatINR(inv.govt_rto_fee)}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums text-slate-900">
                        {formatINR(inv.total_amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-medium tabular-nums text-slate-900">
                        {formatINR(inv.balance_due)}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant="outline" className={getInvoiceBadgeClass(inv.status)}>
                          {inv.status}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={downloadingId === inv.id}
                            onClick={() => void handleDownloadPdf(inv.id, inv.invoice_number)}
                            className="gap-1"
                          >
                            <FileDown className="h-3.5 w-3.5" />
                            {downloadingId === inv.id ? "..." : "PDF"}
                          </Button>
                          {inv.status !== "PAID" ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setPaymentTarget(inv)}
                            >
                              Record Pay
                            </Button>
                          ) : (
                            <span className="text-xs text-slate-400">Settled</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <CreateInvoiceModal
        open={createOpen}
        learners={data?.learners || []}
        onClose={() => setCreateOpen(false)}
      />
      <RecordPaymentModal invoice={paymentTarget} onClose={() => setPaymentTarget(null)} />
    </div>
  );
}

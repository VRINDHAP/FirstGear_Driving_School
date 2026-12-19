"use client";

import { AlertCircle, CheckCircle2, ExternalLink, FileCheck2, RefreshCw, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  useAdminLearnerDetail,
  useVerifyLearnerKyc,
} from "@/features/admin/hooks/use-admin-learners";
import { formatINR } from "@/lib/utils";

interface LearnerDetailModalProps {
  learnerId: string | null;
  onClose: () => void;
}

function getInvoiceBadgeClass(status: "UNPAID" | "PARTIAL" | "PAID"): string {
  if (status === "PAID") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "PARTIAL") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-red-200 bg-red-50 text-red-700";
}

function DocLinkRow({ label, url }: { label: string; url: string | null }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
      <span className="text-slate-700">{label}</span>
      {url ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700"
        >
          View
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      ) : (
        <span className="text-xs text-slate-400">Not uploaded</span>
      )}
    </div>
  );
}

export function LearnerDetailModal({ learnerId, onClose }: LearnerDetailModalProps) {
  const { data, isLoading, isError, error, refetch } = useAdminLearnerDetail(learnerId);
  const verifyMutation = useVerifyLearnerKyc();

  if (!learnerId) return null;

  const handleToggleKyc = () => {
    if (!data) return;
    verifyMutation.mutate({
      learnerId: data.id,
      kycVerified: !data.kyc_verified,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Learner details"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {data?.user?.full_name || "Learner Details"}
            </h2>
            <p className="text-xs text-slate-500">
              KYC verification, documents, enrollments, and payment history
            </p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="space-y-6 p-6">
          {isLoading && (
            <div className="space-y-3">
              <div className="h-20 animate-pulse rounded-md border border-slate-200 bg-slate-50" />
              <div className="h-32 animate-pulse rounded-md border border-slate-200 bg-slate-50" />
              <div className="h-24 animate-pulse rounded-md border border-slate-200 bg-slate-50" />
            </div>
          )}

          {isError && (
            <div className="flex flex-col gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error instanceof Error ? error.message : "Failed to load learner."}</span>
              </div>
              <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
                <RefreshCw className="h-4 w-4" />
                Retry
              </Button>
            </div>
          )}

          {data && (
            <>
              <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  <FileCheck2
                    className={`h-5 w-5 ${data.kyc_verified ? "text-emerald-600" : "text-amber-600"}`}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-slate-900">KYC Status</span>
                      <Badge
                        variant="outline"
                        className={
                          data.kyc_verified
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-amber-200 bg-amber-50 text-amber-700"
                        }
                      >
                        {data.kyc_verified ? "VERIFIED" : "PENDING"}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      {data.enrollment_signed_at
                        ? `Signed on ${new Date(data.enrollment_signed_at).toLocaleDateString("en-IN")}`
                        : "Enrollment form not signed yet"}
                    </p>
                  </div>
                </div>
                <Button
                  size="sm"
                  onClick={handleToggleKyc}
                  disabled={verifyMutation.isPending}
                  className={
                    data.kyc_verified
                      ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                      : "bg-blue-600 text-white hover:bg-blue-700"
                  }
                >
                  {verifyMutation.isPending
                    ? "Updating..."
                    : data.kyc_verified
                      ? "Reset to Pending"
                      : "Verify KYC"}
                </Button>
              </div>

              {verifyMutation.isError && (
                <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {verifyMutation.error instanceof Error
                    ? verifyMutation.error.message
                    : "Failed to update KYC status."}
                </p>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1 text-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Contact
                  </p>
                  <p className="text-slate-900">{data.user?.phone || "—"}</p>
                  <p className="text-slate-600">{data.user?.email || "—"}</p>
                  <p className="text-xs text-slate-500">
                    {data.address || data.pickup_address || "No address on file"}
                  </p>
                </div>

                <div className="space-y-1 text-sm">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Parent &amp; Preferences
                  </p>
                  <p className="text-slate-900">
                    {data.parent ? `${data.parent.full_name} (${data.parent.phone})` : "No linked parent"}
                  </p>
                  <p className="text-xs text-slate-600">
                    Pickup: {data.needs_pickup ? "Yes" : "No"} • Female instructor:{" "}
                    {data.prefers_female_instructor ? "Preferred" : "Any"}
                  </p>
                  <p className="text-xs text-slate-500">
                    Primary car:{" "}
                    {data.primary_vehicle
                      ? `${data.primary_vehicle.code} (${data.primary_vehicle.model_name})`
                      : "Not assigned"}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">KYC Documents</h3>
                <div className="grid gap-2 sm:grid-cols-2">
                  <DocLinkRow label="ID Proof" url={data.id_proof_url} />
                  <DocLinkRow label="Address Proof" url={data.address_proof_url} />
                  <DocLinkRow label="Photograph" url={data.photo_url} />
                  <DocLinkRow label="Digital Signature" url={data.digital_signature_url} />
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">Enrollments</h3>
                {data.enrollments.length === 0 ? (
                  <p className="text-sm text-slate-500">No course enrollments yet.</p>
                ) : (
                  <div className="space-y-2">
                    {data.enrollments.map((enr) => (
                      <div
                        key={enr.id}
                        className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-900">
                            {enr.course?.name || "Course"}
                          </p>
                          <p className="text-xs text-slate-500">
                            {enr.lessons_completed}/{enr.total_lessons} completed •{" "}
                            {enr.lessons_remaining} remaining
                            {enr.extra_lessons_taken > 0
                              ? ` • ${enr.extra_lessons_taken} extra`
                              : ""}
                          </p>
                        </div>
                        <Badge
                          variant="outline"
                          className="border-slate-200 bg-slate-100 text-slate-700"
                        >
                          {enr.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-slate-900">Invoices</h3>
                {data.invoices.length === 0 ? (
                  <p className="text-sm text-slate-500">No invoices generated yet.</p>
                ) : (
                  <div className="overflow-x-auto rounded-md border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                        <tr>
                          <th className="px-3 py-2 font-medium">Invoice</th>
                          <th className="px-3 py-2 text-right font-medium">School + GST</th>
                          <th className="px-3 py-2 text-right font-medium">RTO (0%)</th>
                          <th className="px-3 py-2 text-right font-medium">Due</th>
                          <th className="px-3 py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {data.invoices.map((inv) => {
                          const schoolWithGst =
                            Number(inv.school_fee) +
                            Number(inv.cgst_amount) +
                            Number(inv.sgst_amount);
                          return (
                            <tr key={inv.id}>
                              <td className="px-3 py-2 font-medium text-slate-900">
                                {inv.invoice_number}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                                {formatINR(schoolWithGst)}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums text-slate-700">
                                {formatINR(inv.govt_rto_fee)}
                              </td>
                              <td className="px-3 py-2 text-right tabular-nums text-slate-900">
                                {formatINR(inv.balance_due)}
                              </td>
                              <td className="px-3 py-2">
                                <Badge variant="outline" className={getInvoiceBadgeClass(inv.status)}>
                                  {inv.status}
                                </Badge>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {data.licence_applications.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-semibold text-slate-900">RTO Licence</h3>
                  {data.licence_applications.map((lic) => (
                    <div
                      key={lic.id}
                      className="flex items-center justify-between rounded-md border border-slate-200 px-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-900">
                          {lic.ll_number || "LL pending"}
                        </p>
                        <p className="text-xs text-slate-500">
                          {lic.ll_expiry_date
                            ? `LL expires ${lic.ll_expiry_date}`
                            : "No LL issue date yet"}
                          {lic.dl_eligible_date ? ` • DL eligible ${lic.dl_eligible_date}` : ""}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={
                          lic.stage === "DL_PASSED"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : lic.stage === "DL_FAILED"
                              ? "border-red-200 bg-red-50 text-red-700"
                              : "border-slate-200 bg-slate-100 text-slate-700"
                        }
                      >
                        {lic.stage.replaceAll("_", " ")}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}

              {verifyMutation.isSuccess && (
                <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  KYC status saved and learner notified.
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

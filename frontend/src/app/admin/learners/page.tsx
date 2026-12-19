"use client";

import { useState } from "react";
import { AlertCircle, Eye, RefreshCw, Search, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LearnerDetailModal } from "@/features/admin/components/learner-detail-modal";
import { useAdminLearners } from "@/features/admin/hooks/use-admin-learners";
import type { KycFilter } from "@/features/admin/types";
import { formatINR } from "@/lib/utils";

export default function AdminLearnersPage() {
  const [search, setSearch] = useState("");
  const [kycStatus, setKycStatus] = useState<KycFilter>("all");
  const [selectedLearnerId, setSelectedLearnerId] = useState<string | null>(null);

  const { data, isLoading, isError, error, refetch } = useAdminLearners(search, kycStatus);

  const learners = data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Learners &amp; KYC Directory
          </h1>
          <p className="text-sm text-slate-500">
            Search learners, verify uploaded KYC documents, and review course and fee history.
          </p>
        </div>
        {data && (
          <div className="text-sm text-slate-500 tabular-nums">
            {learners.length} {learners.length === 1 ? "learner" : "learners"}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, phone, or email..."
            className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>

        <select
          value={kycStatus}
          onChange={(e) => setKycStatus(e.target.value as KycFilter)}
          aria-label="Filter by KYC status"
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
        >
          <option value="all">All KYC Status</option>
          <option value="verified">Verified</option>
          <option value="pending">Pending Verification</option>
        </select>
      </div>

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
            <span>{error instanceof Error ? error.message : "Failed to load learners."}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !isError && learners.length === 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Users className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">No learners found</p>
            <p className="text-xs text-slate-500">
              {search || kycStatus !== "all"
                ? "Try clearing your search or KYC filter."
                : "Enrolled learners will appear here once added."}
            </p>
            {(search || kycStatus !== "all") && (
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => {
                  setSearch("");
                  setKycStatus("all");
                }}
              >
                Clear filters
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && learners.length > 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Learner</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Progress</th>
                  <th className="px-5 py-3">KYC</th>
                  <th className="px-5 py-3 text-right">Paid</th>
                  <th className="px-5 py-3 text-right">Due</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {learners.map((learner) => (
                  <tr key={learner.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{learner.full_name}</p>
                      <p className="text-xs text-slate-500">
                        {learner.phone} • {learner.docs_uploaded_count}/3 docs
                        {learner.has_signature ? " • Signed" : ""}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{learner.course_name}</td>
                    <td className="px-5 py-3.5 tabular-nums text-slate-600">
                      {learner.total_lessons > 0
                        ? `${learner.lessons_completed}/${learner.total_lessons}`
                        : "—"}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant="outline"
                        className={
                          learner.kyc_verified
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-amber-200 bg-amber-50 text-amber-700"
                        }
                      >
                        {learner.kyc_verified ? "VERIFIED" : "PENDING"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-slate-700">
                      {formatINR(learner.total_paid_inr)}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums font-medium text-slate-900">
                      {formatINR(learner.balance_due_inr)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => setSelectedLearnerId(learner.id)}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <LearnerDetailModal
        learnerId={selectedLearnerId}
        onClose={() => setSelectedLearnerId(null)}
      />
    </div>
  );
}

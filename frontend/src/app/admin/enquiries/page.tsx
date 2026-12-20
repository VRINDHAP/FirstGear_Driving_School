"use client";

import { useState } from "react";
import { AlertCircle, Inbox, RefreshCw, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useAdminEnquiries,
  useUpdateAdminEnquiry,
} from "@/features/admin/hooks/use-admin-enquiries";
import type { EnquirySource, EnquiryStatus } from "@/features/admin/types";

function getEnquiryBadgeClass(status: EnquiryStatus): string {
  if (status === "CONVERTED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "FOLLOW_UP" || status === "TRIAL_BOOKED") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (status === "LOST") return "border-red-200 bg-red-50 text-red-700";
  return "border-slate-200 bg-slate-100 text-slate-700";
}

export default function AdminEnquiriesPage() {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<EnquiryStatus | "all">("all");
  const [sourceFilter, setSourceFilter] = useState<EnquirySource | "all">("all");

  const { data, isLoading, isError, error, refetch } = useAdminEnquiries({
    search,
    status: statusFilter,
    source: sourceFilter,
  });
  const updateMutation = useUpdateAdminEnquiry();

  const enquiries = data?.enquiries ?? [];
  const staffOptions = data?.staff_options ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Enquiries Pipeline
        </h1>
        <p className="text-sm text-slate-500">
          Track call, walk-in, WhatsApp, and website leads, assign staff, and monitor conversions.
        </p>
      </div>

      {data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                Total Enquiries
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                {data.summary.total}
              </CardTitle>
              <p className="text-xs text-slate-500">{data.summary.new_count} new</p>
            </CardHeader>
          </Card>

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                Trials Booked / Done
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                {data.summary.trials_count}
              </CardTitle>
              <p className="text-xs text-slate-500">Active trial leads</p>
            </CardHeader>
          </Card>

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                Follow-ups Pending
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-amber-700">
                {data.summary.follow_up_count}
              </CardTitle>
              <p className="text-xs text-slate-500">Needs callback</p>
            </CardHeader>
          </Card>

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5">
              <CardDescription className="text-xs font-medium text-slate-500">
                Conversion Rate
              </CardDescription>
              <CardTitle className="text-2xl font-bold tabular-nums text-emerald-700">
                {data.summary.conversion_rate_pct}%
              </CardTitle>
              <p className="text-xs text-slate-500">
                {data.summary.converted_count} enrolled
              </p>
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
            placeholder="Search by name, phone, or email..."
            className="h-10 w-full rounded-md border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as EnquiryStatus | "all")}
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
        >
          <option value="all">All Statuses</option>
          <option value="NEW">NEW</option>
          <option value="TRIAL_BOOKED">TRIAL_BOOKED</option>
          <option value="TRIAL_DONE">TRIAL_DONE</option>
          <option value="FOLLOW_UP">FOLLOW_UP</option>
          <option value="CONVERTED">CONVERTED</option>
          <option value="LOST">LOST</option>
        </select>

        <select
          aria-label="Filter by source"
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as EnquirySource | "all")}
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-700"
        >
          <option value="all">All Sources</option>
          <option value="CALL">CALL</option>
          <option value="WALK_IN">WALK_IN</option>
          <option value="WHATSAPP">WHATSAPP</option>
          <option value="WEBSITE">WEBSITE</option>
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
            <span>{error instanceof Error ? error.message : "Failed to load enquiries."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {updateMutation.isError && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>
            {updateMutation.error instanceof Error
              ? updateMutation.error.message
              : "Failed to update enquiry."}
          </span>
        </div>
      )}

      {!isLoading && !isError && enquiries.length === 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="flex flex-col items-center justify-center gap-2 py-12 text-center">
            <Inbox className="h-8 w-8 text-slate-300" />
            <p className="text-sm font-medium text-slate-900">No enquiries match your filters</p>
            <p className="text-xs text-slate-500">
              New leads from calls, walk-ins, and WhatsApp will appear here.
            </p>
          </CardContent>
        </Card>
      )}

      {!isLoading && !isError && enquiries.length > 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-5 py-3">Lead</th>
                  <th className="px-5 py-3">Source</th>
                  <th className="px-5 py-3">Course / Prefs</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Assigned Staff</th>
                  <th className="px-5 py-3">Follow-up</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {enquiries.map((enq) => (
                  <tr key={enq.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{enq.full_name}</p>
                      <p className="text-xs text-slate-500">
                        {enq.phone}
                        {enq.gender && enq.gender !== "OTHER" ? ` • ${enq.gender.charAt(0) + enq.gender.slice(1).toLowerCase()}` : ""}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        variant="outline"
                        className="border-slate-200 bg-slate-100 text-slate-700"
                      >
                        {enq.source}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-slate-700">{enq.course_name}</p>
                      <p className="text-xs text-slate-500">
                        {enq.vehicle_kind}
                        {enq.needs_pickup ? " • Pickup" : ""}
                        {enq.prefers_female_instructor ? " • Female inst." : ""}
                        {enq.wants_trial_first ? " • Trial" : ""}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className={getEnquiryBadgeClass(enq.status)}>
                          {enq.status.replaceAll("_", " ")}
                        </Badge>
                        <select
                          aria-label={`Status for ${enq.full_name}`}
                          value={enq.status}
                          disabled={updateMutation.isPending}
                          onChange={(e) =>
                            updateMutation.mutate({
                              enquiryId: enq.id,
                              payload: { status: e.target.value as EnquiryStatus },
                            })
                          }
                          className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
                        >
                          <option value="NEW">NEW</option>
                          <option value="TRIAL_BOOKED">TRIAL_BOOKED</option>
                          <option value="TRIAL_DONE">TRIAL_DONE</option>
                          <option value="FOLLOW_UP">FOLLOW_UP</option>
                          <option value="CONVERTED">CONVERTED</option>
                          <option value="LOST">LOST</option>
                        </select>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        aria-label={`Assign staff for ${enq.full_name}`}
                        value={enq.assigned_staff_id || ""}
                        disabled={updateMutation.isPending}
                        onChange={(e) =>
                          updateMutation.mutate({
                            enquiryId: enq.id,
                            payload: {
                              assigned_staff_id: e.target.value || null,
                            },
                          })
                        }
                        className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-700"
                      >
                        <option value="">Unassigned</option>
                        {staffOptions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.full_name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 tabular-nums">
                      {enq.follow_up_date || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

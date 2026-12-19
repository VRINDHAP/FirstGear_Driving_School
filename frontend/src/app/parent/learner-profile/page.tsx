"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { parentApi } from "@/features/parent/api";
import { useParentChildren } from "@/features/parent/hooks/use-parent-children";
import type { ParentLearnerProfile } from "@/features/parent/types";

function formatDate(iso: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function ParentLearnerProfilePage() {
  const { data: childrenList } = useParentChildren();
  const [selectedChildId, setSelectedChildId] = useState("");
  const [profiles, setProfiles] = useState<ParentLearnerProfile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadProfiles = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await parentApi.getLearnerProfile(selectedChildId);
      setProfiles(response.data?.profiles || []);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load learner profile."
      );
    } finally {
      setIsLoading(false);
    }
  }, [selectedChildId]);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Learner Profile
          </h1>
          <p className="text-sm text-slate-500">
            Enrollment details, selected course package, vehicle, and assigned instructor.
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
            onClick={() => void loadProfiles()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {isLoading && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="p-6 text-sm text-slate-500">
            Loading profile details...
          </CardContent>
        </Card>
      )}

      {!isLoading && !errorMessage && profiles.length === 0 && (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="py-10 text-center text-sm text-slate-500">
            No linked learner profiles found.
          </CardContent>
        </Card>
      )}

      {!isLoading &&
        !errorMessage &&
        profiles.map((profile) => (
          <div key={profile.learner_id} className="space-y-4">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-lg text-slate-900">
                      {profile.full_name}
                    </CardTitle>
                    <CardDescription className="text-slate-500">
                      Joined {formatDate(profile.joined_at)} • {profile.phone}
                    </CardDescription>
                  </div>
                  <Badge
                    className={
                      profile.kyc_verified
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-amber-200 bg-amber-50 text-amber-700"
                    }
                  >
                    {profile.kyc_verified ? "KYC VERIFIED" : "KYC PENDING"}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <p className="text-xs font-medium text-slate-500">Email</p>
                  <p className="text-slate-900">{profile.email || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Date of Birth</p>
                  <p className="text-slate-900">{formatDate(profile.date_of_birth)}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Existing LL</p>
                  <p className="text-slate-900">{profile.has_existing_ll ? "Yes" : "No"}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Home Address</p>
                  <p className="text-slate-900">{profile.address || "—"}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Pick-up Address</p>
                  <p className="text-slate-900">
                    {profile.needs_pickup
                      ? profile.pickup_address || "Required"
                      : "Not required"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">Digital Sign-off</p>
                  <p className="text-slate-900">
                    {profile.enrollment_signed_at
                      ? formatDate(profile.enrollment_signed_at)
                      : "Pending"}
                  </p>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-3">
              {/* Enrollment & Course */}
              <Card className="border-slate-200 bg-white shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base text-slate-900">Course Package</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {profile.enrollment ? (
                    <>
                      <p className="font-medium text-slate-900">
                        {profile.enrollment.course_name}
                      </p>
                      <p className="text-slate-600">
                        Status: <span className="font-medium">{profile.enrollment.status}</span>
                      </p>
                      <p className="tabular-nums text-slate-600">
                        Lessons: {profile.enrollment.lessons_completed}/
                        {profile.enrollment.total_lessons} ({profile.enrollment.lessons_remaining}{" "}
                        left)
                      </p>
                      <p className="text-slate-600">
                        Started: {formatDate(profile.enrollment.start_date)}
                      </p>
                      <p className="text-slate-600">
                        Licence Support:{" "}
                        {profile.enrollment.includes_licence_support ? "Included" : "No"}
                      </p>
                    </>
                  ) : (
                    <p className="text-slate-500">No active course enrollment.</p>
                  )}
                </CardContent>
              </Card>

              {/* Vehicle */}
              <Card className="border-slate-200 bg-white shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base text-slate-900">Training Vehicle</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {profile.primary_vehicle ? (
                    <>
                      <p className="font-medium text-slate-900">
                        {profile.primary_vehicle.code} — {profile.primary_vehicle.model_name}
                      </p>
                      <p className="text-slate-600">
                        Type: {profile.primary_vehicle.vehicle_kind}
                      </p>
                      <p className="tabular-nums text-slate-600">
                        Reg No: {profile.primary_vehicle.registration_no}
                      </p>
                    </>
                  ) : (
                    <p className="text-slate-500">No vehicle assigned yet.</p>
                  )}
                </CardContent>
              </Card>

              {/* Assigned Instructor */}
              <Card className="border-slate-200 bg-white shadow-sm">
                <CardHeader>
                  <CardTitle className="text-base text-slate-900">Assigned Instructor</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {profile.assigned_instructor ? (
                    <>
                      <p className="font-medium text-slate-900">
                        {profile.assigned_instructor.full_name}
                      </p>
                      <p className="text-slate-600">
                        Phone: {profile.assigned_instructor.phone || "—"}
                      </p>
                      <p className="text-slate-600">
                        Shift: {profile.assigned_instructor.shift}
                      </p>
                    </>
                  ) : (
                    <p className="text-slate-500">No instructor assigned yet.</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        ))}
    </div>
  );
}

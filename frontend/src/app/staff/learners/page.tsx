"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Eye, RefreshCw, Search, Users, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  fetchLearnerById,
  fetchLearners,
  updateLearner,
} from "@/features/staff/api";
import type {
  EnrollmentStatus,
  Learner,
  LearnerStatusFilter,
} from "@/features/staff/types";
import { formatINR } from "@/lib/utils";

function formatEnrollmentStatus(status: EnrollmentStatus | null) {
  if (!status) {
    return "Not Enrolled";
  }
  if (status === "ACTIVE") return "Active";
  if (status === "COMPLETED") return "Completed";
  if (status === "PAUSED") return "Paused";
  if (status === "CANCELLED") return "Cancelled";
  return status;
}

function getEnrollmentBadgeClass(status: EnrollmentStatus | null) {
  if (status === "ACTIVE") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (status === "COMPLETED") {
    return "border-blue-200 bg-blue-50 text-blue-700";
  }
  if (status === "PAUSED") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (status === "CANCELLED") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

function getKycBadgeClass(verified: boolean) {
  return verified
    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
    : "border-amber-200 bg-amber-50 text-amber-700";
}

function formatStageLabel(stage: string | null) {
  if (!stage) return "Not started";
  return stage.replaceAll("_", " ");
}

function formatDate(isoDate: string | null) {
  if (!isoDate) return "—";
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function StaffLearnersPage() {
  // ---- Filters ----
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<LearnerStatusFilter>("ALL");

  // ---- List state ----
  const [learners, setLearners] = useState<Learner[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // ---- Modal state ----
  const [selectedLearnerId, setSelectedLearnerId] = useState<string | null>(null);
  const [selectedLearner, setSelectedLearner] = useState<Learner | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [modalError, setModalError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // ---- Editable learner form fields (valid database/schema.sql columns) ----
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [address, setAddress] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const [needsPickup, setNeedsPickup] = useState(false);
  const [prefersFemaleInstructor, setPrefersFemaleInstructor] = useState(false);
  const [hasExistingLl, setHasExistingLl] = useState(false);
  const [kycVerified, setKycVerified] = useState(false);

  // Debounce search input slightly so typing does not spam API requests.
  useEffect(() => {
    const timer = setTimeout(() => {
      setAppliedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch learners from GET /api/v1/staff/learners.
  const loadLearners = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetchLearners({
        search: appliedSearch,
        status: statusFilter,
      });
      setLearners(response.data || []);
    } catch (error) {
      if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Could not load learners. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }, [appliedSearch, statusFilter]);

  useEffect(() => {
    void loadLearners();
  }, [loadLearners]);

  function populateForm(learner: Learner) {
    setDateOfBirth(learner.date_of_birth || "");
    setAddress(learner.address || "");
    setPickupAddress(learner.pickup_address || "");
    setNeedsPickup(Boolean(learner.needs_pickup));
    setPrefersFemaleInstructor(Boolean(learner.prefers_female_instructor));
    setHasExistingLl(Boolean(learner.has_existing_ll));
    setKycVerified(Boolean(learner.kyc_verified));
  }

  function closeModal() {
    setSelectedLearnerId(null);
    setSelectedLearner(null);
    setModalError("");
    setIsLoadingDetail(false);
    setIsSaving(false);
  }

  // Close modal on Escape key.
  useEffect(() => {
    if (!selectedLearnerId) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeModal();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedLearnerId]);

  // Open the modal and load fresh details via GET /api/v1/staff/learners/:id.
  async function handleInspect(learner: Learner) {
    setSelectedLearnerId(learner.id);
    setSelectedLearner(learner);
    populateForm(learner);
    setModalError("");
    setIsLoadingDetail(true);

    try {
      const response = await fetchLearnerById(learner.id);
      if (response.data) {
        setSelectedLearner(response.data);
        populateForm(response.data);
      }
    } catch (error) {
      if (error instanceof Error) {
        setModalError(error.message);
      } else {
        setModalError("Could not load learner details.");
      }
    } finally {
      setIsLoadingDetail(false);
    }
  }

  // Save editable learner details via PATCH /api/v1/staff/learners/:id.
  async function handleSaveLearner(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedLearnerId) return;

    setModalError("");
    setSuccessMessage("");
    setIsSaving(true);

    try {
      const response = await updateLearner(selectedLearnerId, {
        date_of_birth: dateOfBirth.trim() === "" ? null : dateOfBirth.trim(),
        address: address.trim() === "" ? null : address.trim(),
        pickup_address: pickupAddress.trim() === "" ? null : pickupAddress.trim(),
        needs_pickup: needsPickup,
        prefers_female_instructor: prefersFemaleInstructor,
        has_existing_ll: hasExistingLl,
        kyc_verified: kycVerified,
      });

      const updatedName = response.data?.full_name || selectedLearner?.full_name || "Learner";
      setSuccessMessage(updatedName + "'s details were updated successfully.");
      closeModal();
      await loadLearners();
    } catch (error) {
      if (error instanceof Error) {
        setModalError(error.message);
      } else {
        setModalError("Could not update learner. Please try again.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  const hasActiveFilters = searchInput.trim() !== "" || statusFilter !== "ALL";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Learners
          </h1>
          <p className="text-sm text-slate-500">
            Search enrolled learners, check course progress and KYC status, and update learner details.
          </p>
        </div>
        {!isLoading && !errorMessage && (
          <div className="text-sm tabular-nums text-slate-500">
            {learners.length} {learners.length === 1 ? "learner" : "learners"}
          </div>
        )}
      </div>

      {/* Error Message Banner */}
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
            onClick={() => void loadLearners()}
            className="gap-1.5 bg-white"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {/* Success Message Banner */}
      {successMessage !== "" && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {successMessage}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by name or phone..."
            aria-label="Search learners by name or phone"
            className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as LearnerStatusFilter)}
          aria-label="Filter learners by status"
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active Enrollment</option>
          <option value="COMPLETED">Completed Enrollment</option>
          <option value="PAUSED">Paused Enrollment</option>
          <option value="CANCELLED">Cancelled Enrollment</option>
          <option value="NOT_ENROLLED">Not Enrolled</option>
          <option value="KYC_VERIFIED">KYC Verified</option>
          <option value="KYC_PENDING">KYC Pending</option>
        </select>

        {hasActiveFilters && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSearchInput("");
              setAppliedSearch("");
              setStatusFilter("ALL");
            }}
            className="h-10 bg-white"
          >
            Clear Filters
          </Button>
        )}
      </div>

      {/* Learners Table */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Learner Directory</CardTitle>
          <CardDescription className="text-slate-500">
            Showing newest learners first. Click View / Edit to inspect or update a profile.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Loading State */}
          {isLoading && (
            <div className="space-y-3 py-2">
              {[1, 2, 3, 4].map((item) => (
                <div
                  key={item}
                  className="h-12 animate-pulse rounded-md border border-slate-100 bg-slate-50"
                />
              ))}
            </div>
          )}

          {/* Empty State */}
          {!isLoading && !errorMessage && learners.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
              <Users className="h-8 w-8 text-slate-300" />
              <p className="text-sm font-medium text-slate-900">No learners found</p>
              <p className="text-xs text-slate-500">
                {hasActiveFilters
                  ? "Try clearing your search or status filter."
                  : "Learners will appear here once enquiries are converted or admitted."}
              </p>
            </div>
          )}

          {/* Data Table */}
          {!isLoading && !errorMessage && learners.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">Phone</th>
                    <th className="py-2 pr-4 font-medium">Course</th>
                    <th className="py-2 pr-4 font-medium">Progress</th>
                    <th className="py-2 pr-4 font-medium">KYC</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 text-right font-medium">Balance Due</th>
                    <th className="py-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {learners.map((learner) => (
                    <tr key={learner.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900">{learner.full_name}</div>
                        <div className="text-xs text-slate-500">
                          {learner.email || "No email"}
                          {learner.needs_pickup ? " • Pickup" : ""}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-slate-700">{learner.phone || "—"}</td>
                      <td className="py-3 pr-4 text-slate-700">
                        {learner.course_name || "Not enrolled"}
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-slate-700">
                        {learner.total_lessons > 0
                          ? `${learner.lessons_completed}/${learner.total_lessons}`
                          : "—"}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className={getKycBadgeClass(learner.kyc_verified)}>
                          {learner.kyc_verified ? "VERIFIED" : "PENDING"}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className={getEnrollmentBadgeClass(learner.enrollment_status)}>
                          {formatEnrollmentStatus(learner.enrollment_status)}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 text-right tabular-nums text-slate-900">
                        {formatINR(learner.balance_due)}
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void handleInspect(learner)}
                          className="gap-1.5 bg-white"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View / Edit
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

      {/* View / Edit Learner Modal */}
      {selectedLearnerId && selectedLearner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={closeModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="learner-modal-title"
        >
          <div
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h2
                  id="learner-modal-title"
                  className="text-lg font-semibold text-slate-900"
                >
                  {selectedLearner.full_name}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedLearner.phone}
                  {selectedLearner.email ? ` • ${selectedLearner.email}` : ""}
                  {` • Joined ${formatDate(selectedLearner.created_at)}`}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 px-6 py-5">
              {modalError !== "" && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {modalError}
                </div>
              )}

              {isLoadingDetail && (
                <p className="text-xs text-slate-500">Refreshing latest learner details...</p>
              )}

              {/* Read-only Summary Section */}
              <div className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-2">
                <div>
                  <span className="block text-xs font-medium text-slate-500">Course &amp; Quota</span>
                  <span className="text-slate-900">
                    {selectedLearner.course_name || "Not enrolled"}
                    {selectedLearner.total_lessons > 0
                      ? ` (${selectedLearner.lessons_completed}/${selectedLearner.total_lessons} done, ${selectedLearner.lessons_remaining} left)`
                      : ""}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-slate-500">RTO Licence Stage</span>
                  <span className="text-slate-900">
                    {formatStageLabel(selectedLearner.licence_stage)}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-slate-500">Guardian / Parent</span>
                  <span className="text-slate-900">
                    {selectedLearner.parent_name
                      ? `${selectedLearner.parent_name}${selectedLearner.parent_phone ? ` (${selectedLearner.parent_phone})` : ""}`
                      : "Not linked"}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-slate-500">Primary Vehicle</span>
                  <span className="text-slate-900">
                    {selectedLearner.primary_vehicle
                      ? `${selectedLearner.primary_vehicle.code} — ${selectedLearner.primary_vehicle.model_name}`
                      : "Not assigned"}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-slate-500">KYC Documents</span>
                  <span className="text-slate-900">
                    {selectedLearner.docs_uploaded_count}/3 uploaded
                    {selectedLearner.has_signature ? " • Signature on file" : ""}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium text-slate-500">Fees Summary</span>
                  <span className="tabular-nums text-slate-900">
                    Paid {formatINR(selectedLearner.total_paid)} • Due{" "}
                    {formatINR(selectedLearner.balance_due)}
                  </span>
                </div>
              </div>

              {/* Editable Form (columns from `learners` table in database/schema.sql) */}
              <form onSubmit={handleSaveLearner} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="learner-dob"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Date of Birth
                    </label>
                    <input
                      id="learner-dob"
                      type="date"
                      value={dateOfBirth}
                      onChange={(event) => setDateOfBirth(event.target.value)}
                      className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="learner-address"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Home Address
                  </label>
                  <textarea
                    id="learner-address"
                    rows={2}
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    placeholder="Enter learner's residential address"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="learner-pickup"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Pick-up Address
                  </label>
                  <input
                    id="learner-pickup"
                    type="text"
                    value={pickupAddress}
                    onChange={(event) => setPickupAddress(event.target.value)}
                    placeholder="e.g., Kothrud Depot, Pune"
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 pt-1 sm:grid-cols-2">
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={needsPickup}
                      onChange={(event) => setNeedsPickup(event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    Needs Home Pick-up
                  </label>

                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={prefersFemaleInstructor}
                      onChange={(event) => setPrefersFemaleInstructor(event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    Prefers Female Instructor
                  </label>

                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={hasExistingLl}
                      onChange={(event) => setHasExistingLl(event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    Has Existing Learner&apos;s Licence
                  </label>

                  <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
                    <input
                      type="checkbox"
                      checked={kycVerified}
                      onChange={(event) => setKycVerified(event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                    />
                    KYC Verified
                  </label>
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={closeModal}
                    disabled={isSaving}
                    className="bg-white"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={isSaving}
                    className="bg-blue-600 text-white hover:bg-blue-700"
                  >
                    {isSaving ? "Saving..." : "Save Changes"}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

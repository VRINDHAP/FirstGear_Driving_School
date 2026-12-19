"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  convertEnquiry,
  createAdmission,
  fetchAdmissions,
  updateAdmissionStatus,
} from "@/features/staff/api";
import type {
  AdmissionsOverview,
  EnrollmentStatus,
} from "@/features/staff/types";
import { formatINR } from "@/lib/utils";

function getEnquiryBadgeClass(status: string) {
  if (status === "CONVERTED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "FOLLOW_UP" || status === "TRIAL_BOOKED") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (status === "LOST") return "border-red-200 bg-red-50 text-red-700";
  return "border-slate-200 bg-slate-100 text-slate-700";
}

function getEnrollmentBadgeClass(status: EnrollmentStatus) {
  if (status === "ACTIVE") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "COMPLETED") return "border-blue-200 bg-blue-50 text-blue-700";
  if (status === "PAUSED") return "border-amber-200 bg-amber-50 text-amber-700";
  return "border-red-200 bg-red-50 text-red-700";
}

export default function StaffAdmissionsPage() {
  const [data, setData] = useState<AdmissionsOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Confirm admission / assign course form state
  const [selectedLearnerId, setSelectedLearnerId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [createInvoice, setCreateInvoice] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Action loading states
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadAdmissions = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await fetchAdmissions();
      setData(response.data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load admissions."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAdmissions();
  }, [loadAdmissions]);

  async function handleConfirmAdmission(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (selectedLearnerId === "") {
      setErrorMessage("Please select a learner.");
      return;
    }
    if (selectedCourseId === "") {
      setErrorMessage("Please select a course.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await createAdmission({
        learner_id: selectedLearnerId,
        course_id: selectedCourseId,
        start_date: startDate || undefined,
        create_invoice: createInvoice,
      });

      const invoiceNote = res.data?.invoice
        ? ` Invoice ${res.data.invoice.invoice_number} created.`
        : "";
      setSuccessMessage("Admission confirmed and course assigned." + invoiceNote);
      setSelectedLearnerId("");
      setSelectedCourseId("");
      await loadAdmissions();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not confirm admission."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleConvertEnquiry(enquiryId: string, fullName: string) {
    setErrorMessage("");
    setSuccessMessage("");
    setConvertingId(enquiryId);
    try {
      const res = await convertEnquiry(enquiryId);
      setSuccessMessage(fullName + " converted to learner. You can now assign a course above.");
      if (res.data?.learner?.id) {
        setSelectedLearnerId(res.data.learner.id);
      }
      await loadAdmissions();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not convert enquiry."
      );
    } finally {
      setConvertingId(null);
    }
  }

  async function handleStatusChange(enrollmentId: string, status: EnrollmentStatus) {
    setErrorMessage("");
    setSuccessMessage("");
    setUpdatingId(enrollmentId);
    try {
      await updateAdmissionStatus(enrollmentId, status);
      setSuccessMessage("Enrollment status updated to " + status + ".");
      await loadAdmissions();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not update enrollment status."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const enquiries = data?.enquiries || [];
  const enrollments = data?.enrollments || [];
  const learners = data?.learners || [];
  const courses = data?.courses || [];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Admissions
        </h1>
        <p className="text-sm text-slate-500">
          Convert pending enquiries into learners, confirm course admissions, and generate GST invoices.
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
            onClick={() => void loadAdmissions()}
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

      {/* Confirm Admission Form */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Confirm Course Admission</CardTitle>
          <CardDescription className="text-slate-500">
            Assign an existing learner to a course. An initial GST-split invoice is generated automatically if checked.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleConfirmAdmission} className="max-w-3xl space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1">
                <label htmlFor="adm-learner" className="block text-sm font-medium text-slate-700">
                  Learner *
                </label>
                <select
                  id="adm-learner"
                  value={selectedLearnerId}
                  onChange={(e) => setSelectedLearnerId(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Select learner...</option>
                  {learners.map((learner) => (
                    <option key={learner.id} value={learner.id}>
                      {learner.full_name} ({learner.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="adm-course" className="block text-sm font-medium text-slate-700">
                  Course *
                </label>
                <select
                  id="adm-course"
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Select course...</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.name} — {formatINR(Number(course.school_fee) + Number(course.govt_rto_fee))}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label htmlFor="adm-start" className="block text-sm font-medium text-slate-700">
                  Start Date
                </label>
                <input
                  id="adm-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={createInvoice}
                  onChange={(e) => setCreateInvoice(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                />
                Generate initial GST invoice automatically
              </label>

              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-blue-600 text-white hover:bg-blue-700"
              >
                {isSubmitting ? "Confirming..." : "Confirm Admission"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Pending & Converted Enquiries Table */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Enquiries Queue</CardTitle>
          <CardDescription className="text-slate-500">
            Pending and converted enquiries. Convert any pending lead before assigning a course.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading enquiries...</p>
          ) : enquiries.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No enquiries available yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">Phone</th>
                    <th className="py-2 pr-4 font-medium">Vehicle</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {enquiries.map((enquiry) => (
                    <tr key={enquiry.id} className="border-b border-slate-100">
                      <td className="py-3 pr-4 font-medium text-slate-900">
                        {enquiry.full_name}
                      </td>
                      <td className="py-3 pr-4 text-slate-700">{enquiry.phone}</td>
                      <td className="py-3 pr-4 text-slate-700">{enquiry.vehicle_kind}</td>
                      <td className="py-3 pr-4">
                        <Badge className={getEnquiryBadgeClass(enquiry.status)}>
                          {enquiry.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">
                        {enquiry.status !== "CONVERTED" ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={convertingId === enquiry.id}
                            onClick={() =>
                              void handleConvertEnquiry(enquiry.id, enquiry.full_name)
                            }
                            className="bg-blue-600 text-white hover:bg-blue-700"
                          >
                            {convertingId === enquiry.id ? "Converting..." : "Convert"}
                          </Button>
                        ) : (
                          <span className="text-xs font-medium text-emerald-700">
                            Converted
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Active & Past Enrollments Table */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Confirmed Admissions</CardTitle>
          <CardDescription className="text-slate-500">
            All course enrollments and their lesson quota progress.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="py-4 text-sm text-slate-500">Loading admissions...</p>
          ) : enrollments.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">
              No confirmed admissions yet. Use the form above to assign a learner to a course.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Learner</th>
                    <th className="py-2 pr-4 font-medium">Course</th>
                    <th className="py-2 pr-4 font-medium">Progress</th>
                    <th className="py-2 pr-4 font-medium">Start Date</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 text-right font-medium">Update Status</th>
                  </tr>
                </thead>
                <tbody>
                  {enrollments.map((enrollment) => (
                    <tr key={enrollment.id} className="border-b border-slate-100">
                      <td className="py-3 pr-4">
                        <div className="font-medium text-slate-900">
                          {enrollment.learner?.user?.full_name || "Unknown"}
                        </div>
                        <div className="text-xs text-slate-500">
                          {enrollment.learner?.user?.phone || ""}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-slate-700">
                        {enrollment.course?.name || "—"}
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-slate-700">
                        {enrollment.lessons_completed}/{enrollment.total_lessons}
                      </td>
                      <td className="py-3 pr-4 tabular-nums text-slate-700">
                        {enrollment.start_date}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge className={getEnrollmentBadgeClass(enrollment.status)}>
                          {enrollment.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">
                        <select
                          value={enrollment.status}
                          disabled={updatingId === enrollment.id}
                          onChange={(e) =>
                            void handleStatusChange(
                              enrollment.id,
                              e.target.value as EnrollmentStatus
                            )
                          }
                          aria-label="Update admission status"
                          className="h-9 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="COMPLETED">COMPLETED</option>
                          <option value="PAUSED">PAUSED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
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

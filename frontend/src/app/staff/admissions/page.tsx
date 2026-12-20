"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, CheckCircle2, RefreshCw, UserCheck } from "lucide-react";
import {
  createAdmission,
  fetchAdmissions,
  updateAdmissionStatus,
} from "@/features/staff/api";
import type { AdmissionsOverview, EnrollmentStatus } from "@/features/staff/types";
import { cn, formatINR } from "@/lib/utils";

function getStatusPillClass(status: EnrollmentStatus) {
  if (status === "ACTIVE") return "bg-emerald-500/20 text-emerald-300";
  if (status === "COMPLETED") return "bg-white/15 text-white";
  if (status === "PAUSED") return "bg-amber-500/20 text-amber-300";
  return "bg-red-500/20 text-red-300";
}

export default function StaffAdmissionsPage() {
  const [data, setData] = useState<AdmissionsOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [selectedLearnerId, setSelectedLearnerId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [createInvoice, setCreateInvoice] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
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

  const enrollments = data?.enrollments || [];
  const learners = data?.learners || [];
  const courses = data?.courses || [];
  const pendingConversionCount = data?.pending_conversion_count ?? 0;

  async function handleConfirmAdmission(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");

    if (selectedLearnerId === "") {
      setErrorMessage("Please select a converted learner.");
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Admissions</h1>
          <p className="mt-0.5 text-sm text-zinc-500">
            Only enquiries converted to learners can be admitted to a course.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAdmissions()}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800 hover:border-zinc-950"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {errorMessage !== "" && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {successMessage !== "" && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* BLACK Card: Confirm Admission (Converted Learners Only) */}
      <section className="rounded-2xl border border-zinc-950 bg-zinc-950 p-6 text-white shadow-md">
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-zinc-300" />
              <h2 className="text-base font-bold text-white">New Admission</h2>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Select a converted learner and assign their course.
            </p>
          </div>
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-200">
            Converted Only ({learners.length})
          </span>
        </div>

        {learners.length === 0 && !isLoading ? (
          <div className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-zinc-300">
              <p className="font-semibold text-white">No converted learners available yet.</p>
              <p className="mt-0.5 text-zinc-400">
                {pendingConversionCount > 0
                  ? `${pendingConversionCount} enquiry(s) waiting — convert an enquiry to a learner first.`
                  : "Create and convert an enquiry first to enable admission."}
              </p>
            </div>
            <Link
              href="/staff/enquiries"
              className="fg-press inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-white px-4 text-xs font-bold text-zinc-950 hover:bg-zinc-200"
            >
              Go to Enquiries
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handleConfirmAdmission} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="adm-learner" className="block text-xs font-medium text-zinc-300">
                  Converted Learner *
                </label>
                <select
                  id="adm-learner"
                  value={selectedLearnerId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedLearnerId(nextId);
                    const match = learners.find((l) => l.id === nextId);
                    if (match?.interested_course_id && !selectedCourseId) {
                      setSelectedCourseId(match.interested_course_id);
                    }
                  }}
                  className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-white focus:border-white focus:outline-none"
                >
                  <option value="">Select converted learner...</option>
                  {learners.map((learner) => (
                    <option key={learner.id} value={learner.id}>
                      {learner.full_name} ({learner.phone})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="adm-course" className="block text-xs font-medium text-zinc-300">
                  Course *
                </label>
                <select
                  id="adm-course"
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-white focus:border-white focus:outline-none"
                >
                  <option value="">Select course...</option>
                  {courses.map((course) => {
                    const totalWithGst =
                      Number(course.school_fee) * 1.18 + Number(course.govt_rto_fee);
                    return (
                      <option key={course.id} value={course.id}>
                        {course.name} — {formatINR(totalWithGst)}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="adm-start" className="block text-xs font-medium text-zinc-300">
                  Start Date
                </label>
                <input
                  id="adm-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800 pt-4">
              <label className="flex items-center gap-2 text-xs text-zinc-300">
                <input
                  type="checkbox"
                  checked={createInvoice}
                  onChange={(e) => setCreateInvoice(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-600 bg-zinc-900 accent-white"
                />
                Generate GST invoice automatically
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="fg-press inline-flex h-10 items-center justify-center rounded-lg bg-white px-5 text-xs font-bold text-zinc-950 hover:bg-zinc-200 disabled:opacity-60"
              >
                {isSubmitting ? "Confirming..." : "Confirm Admission"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Confirmed Admissions — Black Card Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-600">
            Confirmed Admissions ({enrollments.length})
          </h2>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 animate-pulse rounded-2xl bg-zinc-900/90" />
            ))}
          </div>
        ) : enrollments.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-8 text-center text-sm text-zinc-500">
            No confirmed admissions yet.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {enrollments.map((enrollment) => {
              const pct =
                enrollment.total_lessons > 0
                  ? Math.min(
                      100,
                      Math.round((enrollment.lessons_completed / enrollment.total_lessons) * 100)
                    )
                  : 0;

              return (
                <article
                  key={enrollment.id}
                  className="flex flex-col justify-between rounded-2xl border border-zinc-950 bg-zinc-950 p-5 text-white shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold text-white">
                          {enrollment.learner?.user?.full_name || "Unknown"}
                        </h3>
                        <p className="mt-0.5 text-xs text-zinc-400">
                          {enrollment.learner?.user?.phone || "—"}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                          getStatusPillClass(enrollment.status)
                        )}
                      >
                        {enrollment.status}
                      </span>
                    </div>

                    <p className="mt-4 text-sm font-medium text-zinc-200">
                      {enrollment.course?.name || "—"}
                    </p>

                    <div className="mt-3">
                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <span className="tabular-nums">
                          {enrollment.lessons_completed} / {enrollment.total_lessons} lessons
                        </span>
                        <span className="tabular-nums">{pct}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                        <div
                          className="h-full rounded-full bg-white transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-800 pt-3">
                    <span className="text-[11px] tabular-nums text-zinc-400">
                      Started {enrollment.start_date}
                    </span>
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
                      className="h-8 rounded-md border border-zinc-700 bg-zinc-900 px-2 text-[11px] font-medium text-white focus:border-white focus:outline-none"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="COMPLETED">COMPLETED</option>
                      <option value="PAUSED">PAUSED</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </select>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

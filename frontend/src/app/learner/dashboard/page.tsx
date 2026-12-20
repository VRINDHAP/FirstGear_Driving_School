"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Bike,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  FileDown,
  Plus,
  Receipt,
  ShieldCheck,
} from "lucide-react";
import { learnerApi } from "@/features/learner/api";
import {
  LearnerPayModal,
  type LearnerPayTarget,
} from "@/features/learner/components/learner-pay-modal";
import { useLearnerDashboard } from "@/features/learner/hooks/use-learner-dashboard";
import { downloadInvoicePdf, downloadQuotationPdf } from "@/lib/download-pdf";
import { cn } from "@/lib/utils";

function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function vehicleLabel(kind: "CAR" | "SCOOTER") {
  return kind === "SCOOTER" ? "Two-Wheeler" : "Four-Wheeler";
}

export default function LearnerDashboardPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useLearnerDashboard();

  const [quoteBusyKey, setQuoteBusyKey] = useState<string | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [payTarget, setPayTarget] = useState<LearnerPayTarget | null>(null);
  const [withdrawBusyId, setWithdrawBusyId] = useState<string | null>(null);

  const withdrawMutation = useMutation({
    mutationFn: (enrollmentId: string) => learnerApi.cancelEnrollment(enrollmentId),
    onSuccess: async (res) => {
      setPdfError(null);
      setStatusBanner(res.data.message);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["learner", "dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["learner", "payments"] }),
        queryClient.invalidateQueries({ queryKey: ["scheduling", "slots"] }),
        queryClient.invalidateQueries({ queryKey: ["invoices"] }),
      ]);
    },
    onError: (err) => {
      setPdfError(err instanceof Error ? err.message : "Could not cancel enrollment.");
    },
    onSettled: () => setWithdrawBusyId(null),
  });

  const enrollMutation = useMutation({
    mutationFn: (courseId: string) => learnerApi.enrollCourse(courseId),
    onSuccess: async (res) => {
      setPdfError(null);
      setShowAddCourse(false);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["learner", "dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["learner", "payments"] }),
        queryClient.invalidateQueries({ queryKey: ["scheduling", "slots"] }),
        queryClient.invalidateQueries({ queryKey: ["invoices"] }),
        queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] }),
        queryClient.invalidateQueries({ queryKey: ["staff", "dashboard"] }),
      ]);
      setStatusBanner(
        `Course selected! Invoice ${res.data.invoice.invoice_number} (${formatINR(
          res.data.invoice.total_amount
        )}) is ready — pay partially or in full below.`
      );
    },
    onError: (err) => {
      setPdfError(err instanceof Error ? err.message : "Could not enroll in course.");
    },
  });

  async function handleDownloadQuotation(courseId?: string) {
    setPdfError(null);
    const key = courseId || "enrolled";
    setQuoteBusyKey(key);
    try {
      await downloadQuotationPdf(courseId);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Could not generate quotation PDF.");
    } finally {
      setQuoteBusyKey(null);
    }
  }

  async function handleDownloadInvoice(id: string, invoiceNumber: string) {
    setPdfError(null);
    setQuoteBusyKey(`inv-${id}`);
    try {
      await downloadInvoicePdf(id, invoiceNumber);
    } catch (err) {
      setPdfError(err instanceof Error ? err.message : "Could not download invoice PDF.");
    } finally {
      setQuoteBusyKey(null);
    }
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 animate-pulse rounded bg-zinc-200" />
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="h-64 animate-pulse rounded-2xl border border-zinc-200 bg-white lg:col-span-7" />
          <div className="h-64 animate-pulse rounded-2xl bg-zinc-900/90 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <p className="font-medium">Could not load your dashboard.</p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="mt-2 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    );
  }

  const enrolled = data.enrolled_courses || [];
  const enrolledCourseIds = new Set(enrolled.map((e) => e.course?.id).filter(Boolean));
  const unEnrolledCourses = data.available_courses.filter((c) => !enrolledCourseIds.has(c.id));

  const pay = data.payment_summary;
  const hasCourses = enrolled.length > 0;
  const scopeTitle =
    data.allowed_vehicle_kinds.length === 2
      ? "Two-Wheeler & Four-Wheeler"
      : data.allowed_vehicle_kinds[0] === "SCOOTER"
        ? "Two-Wheeler"
        : data.allowed_vehicle_kinds[0] === "CAR"
          ? "Four-Wheeler"
          : "No active course";

  const overallProgressPct =
    data.total_lessons > 0
      ? Math.min(100, Math.round((data.lessons_completed / data.total_lessons) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">
            My Driving Journey
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500">
            {hasCourses
              ? `Enrolled in: ${scopeTitle} (${enrolled.length} active course${enrolled.length > 1 ? "s" : ""}).`
              : "Select a course below to enroll instantly, download its quotation, and pay partially or in full."}
          </p>
        </div>
        <Link
          href="/learner/booking"
          className="fg-press inline-flex items-center justify-center rounded-lg bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          Book Lesson
        </Link>
      </div>

      {statusBanner && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{statusBanner}</span>
        </div>
      )}

      {pdfError && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{pdfError}</span>
        </div>
      )}

      {/* Main Hero Grid: Chosen Course(s) on Left + BLACK Fee Summary Box on Right */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Chosen Course Card(s) */}
        <section className="space-y-4 lg:col-span-7">
          {hasCourses ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-600">
                    Your Chosen Course{enrolled.length > 1 ? "s" : ""}
                  </h2>
                  <span className="rounded-full border border-zinc-300 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-zinc-800">
                    {scopeTitle}
                  </span>
                </div>

                {unEnrolledCourses.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAddCourse((v) => !v)}
                    className="fg-press inline-flex items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:border-zinc-950"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    {showAddCourse ? "Hide Courses" : "Add Another Course"}
                  </button>
                )}
              </div>

              <div className="space-y-3">
                {enrolled.map((enr) => {
                  const c = enr.course;
                  const pct =
                    enr.total_lessons > 0
                      ? Math.min(100, Math.round((enr.lessons_completed / enr.total_lessons) * 100))
                      : 0;
                  const isScooter = c?.vehicle_kind === "SCOOTER";

                  return (
                    <div
                      key={enr.enrollment_id}
                      className="rounded-2xl border border-zinc-300/90 bg-white p-5 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-white">
                            {isScooter ? <Bike className="h-5 w-5" /> : <Car className="h-5 w-5" />}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-bold text-zinc-950">
                                {c?.name || "Driving Course"}
                              </h3>
                              <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-zinc-700">
                                {isScooter ? "Two-Wheeler" : "Four-Wheeler"}
                              </span>
                            </div>
                            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-zinc-500">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {c?.lesson_duration_mins || (isScooter ? 30 : 45)} min / lesson
                              </span>
                              {c?.includes_pickup && <span>· Home pick-up</span>}
                              {c?.includes_theory && <span>· Theory</span>}
                              {c?.simulator_sessions ? <span>· {c.simulator_sessions} simulator</span> : null}
                              {c?.includes_licence_support && <span>· RTO support</span>}
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="text-lg font-bold tabular-nums text-zinc-950">
                            {enr.lessons_remaining}
                          </p>
                          <p className="text-[11px] font-medium text-zinc-500">lessons left</p>
                        </div>
                      </div>

                      <div className="mt-4">
                        <div className="flex items-center justify-between text-xs text-zinc-600">
                          <span className="font-medium tabular-nums">
                            {enr.lessons_completed} / {enr.total_lessons} completed
                          </span>
                          <span className="tabular-nums text-zinc-500">{pct}%</span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
                          <div
                            className="h-full rounded-full bg-zinc-950 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {pay.is_overdue && pay.balance_due > 0.01 && (
                          <span className="mt-2 inline-flex rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-bold text-red-700">
                            Overdue by {pay.days_overdue} day(s)
                          </span>
                        )}
                        {enr.payment_access && (
                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-[11px]">
                            <span className="font-medium text-zinc-700 tabular-nums">
                              Unlocked by payment:{" "}
                              <strong className="text-zinc-950">
                                {enr.payment_access.unlocked_lessons} / {enr.payment_access.total_lessons}
                              </strong>{" "}
                              ({enr.payment_access.paid_percent}% paid)
                            </span>
                            <span
                              className={cn(
                                "font-semibold tabular-nums",
                                enr.payment_access.can_book
                                  ? "text-emerald-700"
                                  : "text-red-700"
                              )}
                            >
                              {enr.payment_access.can_book
                                ? `${enr.payment_access.bookable_lessons_remaining} bookable now`
                                : enr.payment_access.payment_status === "UNPAID"
                                  ? "Pay to unlock"
                                  : "Pay more to unlock"}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                        <Link
                          href="/learner/booking"
                          className="text-xs font-semibold text-zinc-950 underline-offset-2 hover:underline"
                        >
                          Book {isScooter ? "Two-Wheeler" : "Car"} Lesson →
                        </Link>
                        <div className="flex flex-wrap items-center gap-3">
                          {enr.lessons_completed === 0 && (
                            <button
                              type="button"
                              disabled={withdrawBusyId === enr.enrollment_id}
                              onClick={() => {
                                if (!window.confirm("Withdraw from this course? Upcoming scheduled lessons will be cancelled.")) return;
                                setWithdrawBusyId(enr.enrollment_id);
                                withdrawMutation.mutate(enr.enrollment_id);
                              }}
                              className="text-xs font-medium text-red-600 hover:text-red-800 hover:underline disabled:opacity-50"
                            >
                              {withdrawBusyId === enr.enrollment_id ? "Withdrawing..." : "Withdraw"}
                            </button>
                          )}
                          {c && (
                            <button
                              type="button"
                              disabled={quoteBusyKey === c.id}
                              onClick={() => void handleDownloadQuotation(c.id)}
                              className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-950 disabled:opacity-50"
                            >
                              <FileDown className="h-3.5 w-3.5" />
                              {quoteBusyKey === c.id ? "Generating..." : "Course Quotation PDF"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Optional Add Another Course Picker */}
              {showAddCourse && unEnrolledCourses.length > 0 && (
                <div className="space-y-3 rounded-2xl border border-dashed border-zinc-300 bg-white p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-zinc-600">
                    Add Another Course
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {unEnrolledCourses.map((c) => {
                      const totalWithGst = c.school_fee + c.school_fee * 0.18 + c.govt_rto_fee;
                      const isEnrolling =
                        enrollMutation.isPending && enrollMutation.variables === c.id;
                      return (
                        <div
                          key={c.id}
                          className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-3.5"
                        >
                          <div>
                            <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-zinc-700">
                              {vehicleLabel(c.vehicle_kind)}
                            </span>
                            <h3 className="mt-1.5 text-sm font-bold text-zinc-950">{c.name}</h3>
                            <p className="mt-0.5 text-xs text-zinc-500">
                              {c.total_lessons} lessons · {c.lesson_duration_mins} min each
                            </p>
                            <p className="mt-1.5 text-sm font-bold tabular-nums text-zinc-950">
                              {formatINR(totalWithGst)}
                              <span className="ml-1 text-[10px] font-normal text-zinc-500">
                                incl. GST
                              </span>
                            </p>
                          </div>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              disabled={enrollMutation.isPending}
                              onClick={() => enrollMutation.mutate(c.id)}
                              className="fg-press inline-flex h-8 items-center justify-center rounded-lg bg-zinc-950 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                            >
                              {isEnrolling ? "Selecting..." : "Select Course"}
                            </button>
                            <button
                              type="button"
                              disabled={quoteBusyKey === c.id}
                              onClick={() => void handleDownloadQuotation(c.id)}
                              className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-zinc-300 bg-white text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100 disabled:opacity-50"
                            >
                              <FileDown className="h-3 w-3" />
                              Quote
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-3 rounded-2xl border border-zinc-300/90 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-zinc-950">Choose Your Course</h2>
              <p className="text-xs text-zinc-500">
                Select a course below — it will appear immediately in your dashboard, black fee box, and lesson booking calendar. You can also download a quotation first.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {data.available_courses.map((c) => {
                  const totalWithGst = c.school_fee + c.school_fee * 0.18 + c.govt_rto_fee;
                  const isEnrolling =
                    enrollMutation.isPending && enrollMutation.variables === c.id;
                  return (
                    <div
                      key={c.id}
                      className="flex flex-col justify-between rounded-xl border border-zinc-200 bg-zinc-50 p-4"
                    >
                      <div>
                        <span className="rounded-full border border-zinc-200 bg-white px-2 py-0.5 text-[10px] font-semibold uppercase text-zinc-700">
                          {vehicleLabel(c.vehicle_kind)}
                        </span>
                        <h3 className="mt-2 text-sm font-bold text-zinc-950">{c.name}</h3>
                        <p className="mt-0.5 text-xs text-zinc-500">
                          {c.total_lessons} lessons · {c.lesson_duration_mins} min each
                        </p>
                        <p className="mt-2 text-base font-bold tabular-nums text-zinc-950">
                          {formatINR(totalWithGst)}
                          <span className="ml-1 text-[10px] font-normal text-zinc-500">
                            incl. GST
                          </span>
                        </p>
                      </div>
                      <div className="mt-3 space-y-2">
                        <button
                          type="button"
                          disabled={enrollMutation.isPending}
                          onClick={() => enrollMutation.mutate(c.id)}
                          className="fg-press inline-flex h-9 w-full items-center justify-center rounded-lg bg-zinc-950 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                        >
                          {isEnrolling ? "Selecting Course..." : "Select & Enroll"}
                        </button>
                        <button
                          type="button"
                          disabled={quoteBusyKey === c.id}
                          onClick={() => void handleDownloadQuotation(c.id)}
                          className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-50"
                        >
                          <FileDown className="h-3.5 w-3.5" />
                          {quoteBusyKey === c.id ? "Generating..." : "Get Quotation PDF"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Signature BLACK BOX: Amount to Pay, Partial/Full Pay Button & Quotation */}
        <aside className="lg:col-span-5">
          <div className="flex h-full flex-col justify-between rounded-2xl border border-zinc-950 bg-zinc-950 p-6 text-white shadow-md">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                    Fee &amp; Payment Access
                  </p>
                  <p className="mt-1.5 text-3xl font-bold tabular-nums tracking-tight text-white">
                    {pay.total_amount > 0 ? formatINR(pay.balance_due) : "—"}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {pay.payment_status === "PAID"
                      ? "Balance due — Settled in full"
                      : pay.total_amount > 0
                        ? `Remaining balance out of ${formatINR(pay.total_amount)}`
                        : "Select a course to view exact fees"}
                  </p>
                </div>

                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide",
                    pay.payment_status === "PAID" && "bg-emerald-500/20 text-emerald-300",
                    pay.payment_status === "PARTIAL" && "bg-amber-500/20 text-amber-300",
                    pay.payment_status === "UNPAID" && "bg-red-500/20 text-red-300",
                    pay.payment_status === "NO_COURSE" && "bg-zinc-800 text-zinc-300"
                  )}
                >
                  {pay.payment_status === "PAID"
                    ? "Paid"
                    : pay.payment_status === "PARTIAL"
                      ? "Partial"
                      : pay.payment_status === "UNPAID"
                        ? "Unpaid"
                        : "No Course"}
                </span>
              </div>

              {pay.total_amount > 0 && (
                <>
                  {/* Payment Progress Bar */}
                  <div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-zinc-400">
                        Paid:{" "}
                        <strong className="tabular-nums text-emerald-300">
                          {formatINR(pay.amount_paid)}
                        </strong>
                      </span>
                      <span className="tabular-nums font-semibold text-zinc-200">
                        {pay.paid_percent}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          pay.payment_status === "PAID"
                            ? "bg-emerald-400"
                            : pay.payment_status === "PARTIAL"
                              ? "bg-amber-400"
                              : "bg-zinc-600"
                        )}
                        style={{ width: `${pay.paid_percent}%` }}
                      />
                    </div>
                  </div>

                  {/* GST & Fee Breakdown */}
                  <dl className="space-y-2 border-y border-zinc-800 py-3.5 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-zinc-400">Base Course Fee</dt>
                      <dd className="tabular-nums text-zinc-100">{formatINR(pay.school_fee)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-zinc-400">
                        GST ({pay.gst_rate_percent}%: CGST + SGST)
                      </dt>
                      <dd className="tabular-nums text-zinc-100">
                        {formatINR(pay.cgst_amount + pay.sgst_amount)}
                      </dd>
                    </div>
                    {pay.govt_rto_fee > 0 && (
                      <div className="flex justify-between">
                        <dt className="text-zinc-400">Govt. RTO Fee (0% GST)</dt>
                        <dd className="tabular-nums text-zinc-100">{formatINR(pay.govt_rto_fee)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-zinc-800 pt-2 font-semibold text-white">
                      <dt>Total Course Cost</dt>
                      <dd className="tabular-nums">{formatINR(pay.total_amount)}</dd>
                    </div>
                  </dl>

                  {/* Lesson Access Follow-Up Notice */}
                  <div className="flex items-start gap-2 rounded-xl border border-zinc-800 bg-zinc-900 p-3 text-xs">
                    {pay.lesson_access_status === "FULL_ACCESS" ? (
                      <>
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        <p className="text-zinc-300">
                          <strong className="text-white">Full lesson access active.</strong> All
                          course fees are settled.
                        </p>
                      </>
                    ) : pay.lesson_access_status === "ACTIVE_PARTIAL" ? (
                      <>
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                        <p className="text-zinc-300">
                          <strong className="text-amber-300">Partial payment active.</strong> Clear{" "}
                          <strong className="text-white">{formatINR(pay.balance_due)}</strong>{" "}
                          during the course to maintain uninterrupted access.
                        </p>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                        <p className="text-zinc-300">
                          Pay in full ({formatINR(pay.total_amount)}) or start with a{" "}
                          <strong className="text-white">
                            50% partial payment ({formatINR(pay.min_partial_amount)})
                          </strong>{" "}
                          to keep your lesson access active.
                        </p>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Action Buttons Inside Black Box */}
            <div className="mt-5 space-y-2">
              {pay.has_invoice && pay.balance_due > 0.01 && (
                <button
                  type="button"
                  onClick={() =>
                    setPayTarget({
                      invoiceId: pay.latest_invoice_id ?? undefined,
                      invoiceNumber: pay.latest_invoice_number ?? undefined,
                      totalAmount: pay.total_amount,
                      amountPaid: pay.amount_paid,
                      balanceDue: pay.balance_due,
                    })
                  }
                  className="fg-press inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-white text-xs font-bold text-zinc-950 hover:bg-zinc-200"
                >
                  <CreditCard className="h-4 w-4" />
                  Pay Now (Partial / Full)
                </button>
              )}

              {hasCourses && (
                <button
                  type="button"
                  disabled={quoteBusyKey === "enrolled"}
                  onClick={() => void handleDownloadQuotation()}
                  className={cn(
                    "fg-press inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg text-xs font-semibold disabled:opacity-60",
                    pay.has_invoice && pay.balance_due > 0.01
                      ? "border border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-zinc-500"
                      : "bg-white text-zinc-950 hover:bg-zinc-200"
                  )}
                >
                  <FileDown className="h-3.5 w-3.5" />
                  {quoteBusyKey === "enrolled"
                    ? "Generating Quotation..."
                    : "Download Course Quotation PDF"}
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/learner/payments"
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-white"
                >
                  <Receipt className="h-3.5 w-3.5" />
                  Payments
                </Link>
                {pay.latest_invoice_id && pay.latest_invoice_number ? (
                  <button
                    type="button"
                    disabled={quoteBusyKey === `inv-${pay.latest_invoice_id}`}
                    onClick={() =>
                      void handleDownloadInvoice(
                        pay.latest_invoice_id!,
                        pay.latest_invoice_number!
                      )
                    }
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-white disabled:opacity-60"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    Tax Invoice
                  </button>
                ) : (
                  <Link
                    href="/learner/booking"
                    className="inline-flex h-9 items-center justify-center rounded-lg border border-zinc-700 bg-zinc-900 text-xs font-medium text-zinc-200 hover:border-zinc-500 hover:text-white"
                  >
                    Book Slot
                  </Link>
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Compact Secondary Status Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-300/90 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-zinc-500">Overall Course Progress</p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-zinc-950">
            {overallProgressPct}%
          </p>
          <p className="mt-0.5 text-xs tabular-nums text-zinc-500">
            {data.lessons_completed} of {data.total_lessons} total lessons done
          </p>
        </div>

        <div className="rounded-xl border border-zinc-300/90 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-zinc-500">KYC Verification</p>
          <span
            className={cn(
              "mt-2 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold",
              data.kyc_verified
                ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border border-zinc-200 bg-zinc-100 text-zinc-700"
            )}
          >
            {data.kyc_verified ? "Verified" : "Pending"}
          </span>
        </div>

        <div className="rounded-xl border border-zinc-300/90 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-zinc-500">RTO Licence Stage</p>
          <p className="mt-1.5 text-base font-bold text-zinc-950">
            {data.licence_stage ? data.licence_stage.replace(/_/g, " ") : "Not Started"}
          </p>
        </div>
      </div>

      {/* Quick Navigation Cards */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Link
          href="/learner/schedule"
          className="rounded-xl border border-zinc-300/90 bg-white p-4 text-sm font-semibold text-zinc-950 shadow-sm hover:border-zinc-950"
        >
          View Schedule →
        </Link>
        <Link
          href="/learner/road-sign-quiz"
          className="rounded-xl border border-zinc-300/90 bg-white p-4 text-sm font-semibold text-zinc-950 shadow-sm hover:border-zinc-950"
        >
          Start Practice Quiz →
        </Link>
        <Link
          href="/learner/licence"
          className="rounded-xl border border-zinc-300/90 bg-white p-4 text-sm font-semibold text-zinc-950 shadow-sm hover:border-zinc-950"
        >
          Track RTO Licence →
        </Link>
      </div>

      <LearnerPayModal
        open={Boolean(payTarget)}
        target={payTarget}
        onClose={() => setPayTarget(null)}
        onSuccess={({ amount, status, balanceDue }) => {
          setStatusBanner(
            status === "PAID"
              ? `Payment of ${formatINR(amount)} received! Your invoice is now paid in full.`
              : `Partial payment of ${formatINR(amount)} received! Remaining balance: ${formatINR(
                  balanceDue
                )}.`
          );
        }}
      />
    </div>
  );
}

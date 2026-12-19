"use client";

import Link from "next/link";
import { useLearnerDashboard } from "@/features/learner/hooks/use-learner-dashboard";

function formatINR(amount: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

export default function LearnerDashboardPage() {
  const { data, isLoading, isError, refetch } = useLearnerDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
          <div className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
          <div className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
          <div className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <p className="font-medium">Could not load your dashboard.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-2 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    );
  }

  const progressPercent =
    data.total_lessons > 0
      ? Math.min(100, Math.round((data.lessons_completed / data.total_lessons) * 100))
      : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            My Driving Journey
          </h1>
          <p className="text-sm text-slate-500">
            Track your lesson quota, licence stage, and pending fees.
          </p>
        </div>
        <Link
          href="/learner/booking"
          className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Book Lesson
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Lessons Remaining</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
            {data.lessons_remaining}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {data.lessons_completed} / {data.total_lessons} completed
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">KYC Status</p>
          <span
            className={`mt-2 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
              data.kyc_verified
                ? "bg-emerald-50 text-emerald-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {data.kyc_verified ? "KYC_VERIFIED" : "PENDING"}
          </span>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Licence Stage</p>
          <p className="mt-2 text-base font-semibold text-slate-900">
            {data.licence_stage ? data.licence_stage.replace(/_/g, " ") : "Not Started"}
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Balance Due</p>
          <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900">
            {formatINR(data.balance_due_inr)}
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-slate-900">Course Progress</span>
          <span className="tabular-nums text-slate-500">{progressPercent}%</span>
        </div>
        <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-blue-600 transition-all"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Link
          href="/learner/schedule"
          className="rounded-lg border border-slate-200 bg-white p-4 text-sm font-medium text-slate-900 shadow-sm hover:border-slate-300"
        >
          View Schedule →
        </Link>
        <Link
          href="/learner/road-sign-quiz"
          className="rounded-lg border border-slate-200 bg-white p-4 text-sm font-medium text-slate-900 shadow-sm hover:border-slate-300"
        >
          Start Practice Quiz →
        </Link>
        <Link
          href="/learner/licence"
          className="rounded-lg border border-slate-200 bg-white p-4 text-sm font-medium text-slate-900 shadow-sm hover:border-slate-300"
        >
          Track RTO Licence →
        </Link>
      </div>
    </div>
  );
}

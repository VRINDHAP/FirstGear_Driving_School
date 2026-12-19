"use client";

import { type FormEvent, useState } from "react";
import {
  useLearnerLicence,
  useSubmitLicenceReview,
} from "@/features/learner/hooks/use-learner-licence";

const STAGES = [
  "DOCUMENTS_PENDING",
  "DOCUMENTS_COLLECTED",
  "LL_APPLIED",
  "LL_TEST_SCHEDULED",
  "LL_ISSUED",
  "DL_ELIGIBLE",
  "DL_TEST_BOOKED",
  "DL_PASSED",
];

function formatDate(dateStr: string | null) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function LearnerLicencePage() {
  const { data: licence, isLoading, isError, refetch } = useLearnerLicence();
  const submitReview = useSubmitLicenceReview();

  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [reviewSaved, setReviewSaved] = useState(false);

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setReviewSaved(false);
    await submitReview.mutateAsync({
      review_rating: rating,
      review_text: reviewText,
    });
    setReviewSaved(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="h-48 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <p className="font-medium">Could not load your licence application.</p>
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

  if (!licence) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          RTO Licence Tracker
        </h1>
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">
            No licence application has been started yet.
          </p>
        </div>
      </div>
    );
  }

  const currentIdx = STAGES.indexOf(licence.stage);

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            RTO Licence Tracker
          </h1>
          <p className="text-sm text-slate-500">{licence.rto_office}</p>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
            licence.stage === "DL_PASSED"
              ? "bg-emerald-50 text-emerald-700"
              : licence.stage === "DL_FAILED"
              ? "bg-red-50 text-red-700"
              : "bg-slate-100 text-slate-700"
          }`}
        >
          {licence.stage}
        </span>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <ol className="space-y-3">
          {STAGES.map((stage, idx) => {
            const done = currentIdx >= idx;
            return (
              <li key={stage} className="flex items-center gap-3 text-sm">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                    done
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {idx + 1}
                </span>
                <span
                  className={
                    done ? "font-medium text-slate-900" : "text-slate-400"
                  }
                >
                  {stage.replace(/_/g, " ")}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <dl className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-500">LL Number</dt>
            <dd className="mt-1 font-medium text-slate-900">
              {licence.ll_number || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">DL Eligible (30d)</dt>
            <dd className="mt-1 font-medium text-slate-900">
              {formatDate(licence.dl_eligible_date)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">LL Expiry (6m)</dt>
            <dd className="mt-1 font-medium text-slate-900">
              {formatDate(licence.ll_expiry_date)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">DL Test Date</dt>
            <dd className="mt-1 font-medium text-slate-900">
              {formatDate(licence.dl_test_date)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">DL Number</dt>
            <dd className="mt-1 font-medium text-slate-900">
              {licence.dl_number || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-500">Attempts</dt>
            <dd className="mt-1 font-medium tabular-nums text-slate-900">
              {licence.attempt_count}
            </dd>
          </div>
        </dl>
      </div>

      {licence.stage === "DL_PASSED" && (
        <form
          onSubmit={handleReviewSubmit}
          className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h2 className="text-base font-semibold text-slate-900">
            Post-Pass Review
          </h2>
          <div>
            <label className="block text-xs font-medium text-slate-500">
              Rating (1–5)
            </label>
            <select
              value={rating}
              onChange={(e) => setRating(Number(e.target.value))}
              className="mt-1 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900"
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} Star{n > 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500">
              Feedback
            </label>
            <textarea
              rows={3}
              value={reviewText}
              onChange={(e) => setReviewText(e.target.value)}
              placeholder="Share your experience with FirstGear..."
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          {reviewSaved && (
            <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
              Thank you! Your review has been saved.
            </p>
          )}
          <button
            type="submit"
            disabled={submitReview.isPending}
            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {submitReview.isPending ? "Submitting..." : "Submit Review"}
          </button>
        </form>
      )}
    </div>
  );
}

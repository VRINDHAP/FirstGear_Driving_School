"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Reusable loading skeleton cards matching the instructor portal pattern. */
export function LoadingCards({ count = 3, height = "h-28" }: { count?: number; height?: string }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className={`${height} animate-pulse rounded-xl border border-slate-200 bg-white`} />
      ))}
    </div>
  );
}

/** Reusable error state with retry button. */
export function ErrorCard({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-center gap-2 font-medium">
        <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="fg-press min-h-10 gap-1.5 border-red-200 bg-white text-red-700 hover:bg-red-100"
        >
          <RefreshCw className="h-4 w-4" />
          Retry
        </Button>
      )}
    </div>
  );
}

/** Reusable empty state with optional hint. */
export function EmptyCard({ message, hint, children }: { message: string; hint?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <svg
        className="mb-3 h-16 w-32 text-slate-900/40"
        viewBox="0 0 128 64"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M12 52C12 42.7157 19.7157 35 29 35H99C108.284 35 116 42.7157 116 52V56H12V52Z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="40" cy="44" r="4" stroke="currentColor" strokeWidth="2" />
        <circle cx="88" cy="44" r="4" stroke="currentColor" strokeWidth="2" />
        <path
          d="M29 35V19C29 13.4772 33.4772 9 39 9H89C94.5228 9 99 13.4772 99 19V35"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <p className="text-base font-semibold text-slate-900">{message}</p>
      {hint && <p className="mt-1 text-sm text-slate-500">{hint}</p>}
      {children}
    </div>
  );
}

/** Inline error banner for forms or sections. */
export function InlineError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-medium text-red-700"
    >
      <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
      <span>{message}</span>
    </div>
  );
}

/** Inline success banner. */
export function InlineSuccess({ message }: { message: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">
      <svg className="h-4 w-4 shrink-0 text-emerald-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
      <span>{message}</span>
    </div>
  );
}

/** Inline warning banner (e.g., 3-hour cancellation warning). */
export function InlineWarning({ message }: { message: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-700">
      <svg className="h-4 w-4 shrink-0 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="13" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
      <span>{message}</span>
    </div>
  );
}
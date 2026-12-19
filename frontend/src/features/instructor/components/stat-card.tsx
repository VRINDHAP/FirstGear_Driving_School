import type { ReactNode } from "react";
import { CardDotPattern } from "@/features/instructor/components/card-svgs";
import { cn } from "@/lib/utils";

/**
 * High-contrast Black & White metric card with optional monochrome SVG corner motif.
 * `tone="inverted"` renders a solid black card with white typography and subtle dot grid.
 */
export function StatCard({
  label,
  value,
  helper,
  illustration,
  tone = "default",
}: {
  label: string;
  value: string | number;
  helper?: string;
  illustration?: ReactNode;
  tone?: "default" | "inverted" | "warning";
}) {
  const isInverted = tone === "inverted" || tone === "warning";

  return (
    <div
      className={cn(
        "fg-card relative overflow-hidden rounded-xl border p-5",
        isInverted
          ? "border-zinc-950 bg-zinc-950 text-white shadow-sm"
          : "border-zinc-200 bg-white text-zinc-950 shadow-sm"
      )}
    >
      {isInverted && <CardDotPattern className="text-white/10" />}

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p
            className={cn(
              "text-xs font-medium uppercase tracking-wider",
              isInverted ? "text-zinc-400" : "text-zinc-500"
            )}
          >
            {label}
          </p>
          <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums leading-none">
            {value}
          </p>
          {helper && (
            <p
              className={cn(
                "mt-2 text-xs font-medium",
                isInverted ? "text-zinc-300" : "text-zinc-500"
              )}
            >
              {helper}
            </p>
          )}
        </div>

        {illustration && (
          <div
            className={cn(
              "shrink-0 transition-transform duration-200",
              isInverted ? "text-white/25" : "text-zinc-900/15"
            )}
          >
            {illustration}
          </div>
        )}
      </div>
    </div>
  );
}

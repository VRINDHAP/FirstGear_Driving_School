import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * One big, readable number with a label. `tone="warning"` turns it amber to draw attention
 * (e.g. lessons still waiting for notes).
 */
export function StatCard({
  label,
  value,
  helper,
  tone = "default",
}: {
  label: string;
  value: string | number;
  helper?: string;
  tone?: "default" | "warning";
}) {
  return (
    <Card
      className={cn(
        "border-slate-200 bg-white shadow-sm",
        tone === "warning" && "border-amber-200 bg-amber-50"
      )}
    >
      <CardContent className="p-5">
        <p className="text-xs font-medium text-slate-600">{label}</p>
        <p
          className={cn(
            "mt-1 text-3xl font-bold tabular-nums",
            tone === "warning" ? "text-amber-700" : "text-slate-900"
          )}
        >
          {value}
        </p>
        {helper && <p className="mt-1 text-xs text-slate-500">{helper}</p>}
      </CardContent>
    </Card>
  );
}

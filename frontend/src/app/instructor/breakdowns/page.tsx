"use client";

// Vehicle breakdown report (e.g. "Car 7 won't start at 6:15 AM").
//
// One submit does everything on the server: flags the vehicle, logs the incident, alerts
// Admin + Staff, and warns the learners (and parents) whose lessons used that vehicle.
// The result card then lists those lessons so the instructor knows who is affected.
import { useState } from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/features/instructor/components/page-header";
import { ErrorCard, InlineError, LoadingCards } from "@/features/instructor/components/state-views";
import {
  useInstructorVehicles,
  useReportBreakdown,
} from "@/features/instructor/hooks/use-instructor-vehicles";
import { formatIstDateTime } from "@/features/instructor/utils";

export default function InstructorBreakdownsPage() {
  const { data: vehicles = [], isLoading, isError, error, refetch } = useInstructorVehicles();
  const report = useReportBreakdown();

  const [pickedVehicleId, setPickedVehicleId] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");

  // Default to the first vehicle that is not already broken (assigned-today ones come first).
  const reportable = vehicles.filter((v) => v.status !== "BREAKDOWN");
  const vehicleId = pickedVehicleId || reportable[0]?.id || "";
  const chosen = vehicles.find((v) => v.id === vehicleId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosen) return;

    // Reporting is consequential (it alerts people and blocks the car), so confirm first.
    const ok = window.confirm(
      `Report ${chosen.code} as BROKEN DOWN?\n\nThis alerts Admin and warns learners booked on this vehicle.`
    );
    if (!ok) return;

    report.mutate(
      { vehicleId: chosen.id, payload: { location: location.trim(), description: description.trim() } },
      {
        onSuccess: () => {
          setLocation("");
          setDescription("");
          setPickedVehicleId("");
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Report Breakdown"
        subtitle="Alert the office immediately so affected lessons can move to another vehicle."
      />

      {isLoading && <LoadingCards count={1} height="h-80" />}

      {isError && (
        <ErrorCard
          message={error instanceof Error ? error.message : "Could not load vehicles."}
          onRetry={() => void refetch()}
        />
      )}

      {report.isSuccess && (
        <div role="status" className="max-w-xl space-y-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <p className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            {report.data.vehicle_code} marked as broken down. Admin has been alerted.
          </p>
          {report.data.affected_lessons_count > 0 ? (
            <>
              <p>
                {report.data.affected_lessons_count} lesson(s) need another vehicle. Those learners were
                notified:
              </p>
              <ul className="space-y-0.5 pl-6 tabular-nums">
                {report.data.affected_lessons.slice(0, 6).map((l) => (
                  <li key={l.lesson_id} className="list-disc">
                    {formatIstDateTime(l.start_time)} — {l.learner_name}
                  </li>
                ))}
                {report.data.affected_lessons_count > 6 && (
                  <li className="list-none">+ {report.data.affected_lessons_count - 6} more</li>
                )}
              </ul>
            </>
          ) : (
            <p>No upcoming lessons use this vehicle.</p>
          )}
        </div>
      )}

      {!isLoading && !isError && (
        <Card className="max-w-xl border-slate-200 bg-white shadow-sm">
          <CardContent className="p-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="vehicle" className="text-sm font-medium text-slate-900">
                  Which vehicle?
                </label>
                <select
                  id="vehicle"
                  value={vehicleId}
                  onChange={(e) => setPickedVehicleId(e.target.value)}
                  className="h-12 w-full rounded-md border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id} disabled={v.status === "BREAKDOWN"}>
                      {v.assigned_today ? "★ " : ""}
                      {v.code} · {v.model_name} ({v.registration_no})
                      {v.status === "BREAKDOWN" ? " — already reported" : ""}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500">★ = vehicle you are teaching in today.</p>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="location" className="text-sm font-medium text-slate-900">
                  Where are you?
                </label>
                <input
                  id="location"
                  type="text"
                  required
                  minLength={2}
                  maxLength={200}
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g. Outside learner's gate, Kothrud"
                  className="h-12 w-full rounded-md border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="issue" className="text-sm font-medium text-slate-900">
                  What is wrong?
                </label>
                <textarea
                  id="issue"
                  required
                  minLength={4}
                  maxLength={500}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Engine will not start, battery looks dead"
                  className="w-full rounded-md border border-slate-300 bg-white p-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              {report.isError && <InlineError message={report.error.message} />}

              <Button
                type="submit"
                variant="destructive"
                disabled={report.isPending || !chosen}
                className="min-h-12 w-full gap-2 text-base"
              >
                <AlertTriangle className="h-5 w-5" />
                {report.isPending ? "Sending alert..." : "Report Breakdown Now"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

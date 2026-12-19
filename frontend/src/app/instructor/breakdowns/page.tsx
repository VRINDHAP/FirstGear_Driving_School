"use client";

import { useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  useInstructorVehicles,
  useReportBreakdown,
} from "@/features/instructor/hooks/use-instructor-vehicles";

export default function InstructorBreakdownsPage() {
  const { data: vehicles = [], isLoading, isError, error, refetch } = useInstructorVehicles();
  const reportBreakdown = useReportBreakdown();

  const [vehicleId, setVehicleId] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");

  const activeVehicleId = vehicleId || (vehicles[0]?.id ?? "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVehicleId) return;

    reportBreakdown.mutate(
      {
        vehicleId: activeVehicleId,
        payload: { location: location.trim(), description: description.trim() },
      },
      {
        onSuccess: () => {
          setLocation("");
          setDescription("");
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Report Vehicle Breakdown
        </h1>
        <p className="text-sm text-slate-500">
          Immediately alert Admin &amp; Office Staff so affected lessons can be reassigned to another vehicle.
        </p>
      </div>

      {isLoading && (
        <div className="h-72 max-w-xl animate-pulse rounded-lg border border-slate-200 bg-white" />
      )}

      {isError && (
        <div className="flex max-w-xl flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error instanceof Error ? error.message : "Failed to load vehicles."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {!isLoading && !isError && (
        <Card className="max-w-xl border-slate-200 bg-white shadow-sm">
          <CardHeader>
            <CardTitle className="text-base font-semibold text-slate-900">
              Urgent Breakdown Alert
            </CardTitle>
            <CardDescription className="text-sm text-slate-500">
              Marks the vehicle as BREAKDOWN and sends a live WebSocket notification.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="vehicle-select" className="text-xs font-medium text-slate-700">
                  Vehicle
                </label>
                <select
                  id="vehicle-select"
                  value={activeVehicleId}
                  onChange={(e) => setVehicleId(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                >
                  {vehicles.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.code} • {v.model_name} ({v.registration_no}) [{v.status}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="breakdown-location" className="text-xs font-medium text-slate-700">
                  Current Location
                </label>
                <input
                  id="breakdown-location"
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Outside Kothrud Depot Gate"
                  className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="breakdown-desc" className="text-xs font-medium text-slate-700">
                  Issue Description
                </label>
                <textarea
                  id="breakdown-desc"
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Car won't start, battery seems dead."
                  className="w-full rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
                />
              </div>

              {reportBreakdown.isError && (
                <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{reportBreakdown.error.message}</span>
                </div>
              )}

              {reportBreakdown.isSuccess && (
                <div className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {reportBreakdown.data.vehicle_code} marked as BREAKDOWN. Admin alerted (
                    <strong className="tabular-nums">
                      {reportBreakdown.data.affected_lessons_count}
                    </strong>{" "}
                    upcoming lessons affected).
                  </span>
                </div>
              )}

              <Button
                type="submit"
                variant="destructive"
                disabled={reportBreakdown.isPending || !activeVehicleId}
                className="min-h-10 w-full gap-2"
              >
                <AlertTriangle className="h-4 w-4" />
                {reportBreakdown.isPending ? "Sending Alert..." : "Report Breakdown Now"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

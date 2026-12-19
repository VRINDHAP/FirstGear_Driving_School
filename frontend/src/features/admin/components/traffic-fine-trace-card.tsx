"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useTraceTrafficFine } from "@/features/admin/hooks/use-admin-vehicles";
import type { AdminVehicleItem } from "@/features/admin/types";

interface TrafficFineTraceCardProps {
  vehicles: AdminVehicleItem[];
}

export function TrafficFineTraceCard({ vehicles }: TrafficFineTraceCardProps) {
  const [vehicleId, setVehicleId] = useState("");
  const [incidentTime, setIncidentTime] = useState("");
  const [saveFine, setSaveFine] = useState(false);
  const [challanNo, setChallanNo] = useState("");
  const [violationType, setViolationType] = useState("");
  const [location, setLocation] = useState("");
  const [amount, setAmount] = useState("");

  const traceMutation = useTraceTrafficFine();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicleId || !incidentTime) return;

    traceMutation.mutate({
      vehicle_id: vehicleId,
      incident_time: new Date(incidentTime).toISOString(),
      save_fine: saveFine,
      ...(saveFine
        ? {
            challan_no: challanNo.trim(),
            violation_type: violationType.trim(),
            location: location.trim() || undefined,
            amount: Number(amount || 0),
          }
        : {}),
    });
  };

  return (
    <Card className="border-slate-200 bg-white shadow-sm">
      <CardHeader className="p-5 pb-3">
        <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <Search className="h-4 w-4 text-blue-600" />
          Traffic Fine Driver Trace
        </CardTitle>
        <CardDescription className="text-xs text-slate-500">
          Match a vehicle &amp; challan timestamp to the exact lesson, instructor, and learner.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 p-5 pt-2">
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Vehicle
              <select
                required
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
              >
                <option value="">Select vehicle...</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.code} — {v.registration_no}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs font-medium text-slate-600">
              Incident Date &amp; Time
              <input
                required
                type="datetime-local"
                value={incidentTime}
                onChange={(e) => setIncidentTime(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={saveFine}
              onChange={(e) => setSaveFine(e.target.checked)}
              className="rounded border-slate-300"
            />
            Also save this challan to the database
          </label>

          {saveFine && (
            <div className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2">
              <input
                required
                placeholder="Challan No (e.g., MH12-9981)"
                value={challanNo}
                onChange={(e) => setChallanNo(e.target.value)}
                className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
              />
              <input
                required
                placeholder="Violation (e.g., Signal jump)"
                value={violationType}
                onChange={(e) => setViolationType(e.target.value)}
                className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
              />
              <input
                placeholder="Location (optional)"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
              />
              <input
                required
                type="number"
                min="0"
                step="0.01"
                placeholder="Fine amount (₹)"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
              />
            </div>
          )}

          <Button
            type="submit"
            disabled={traceMutation.isPending || !vehicleId || !incidentTime}
            className="bg-blue-600 text-white hover:bg-blue-700"
          >
            {traceMutation.isPending ? "Tracing..." : "Trace Driver"}
          </Button>
        </form>

        {traceMutation.isError && (
          <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>
              {traceMutation.error instanceof Error
                ? traceMutation.error.message
                : "Failed to trace traffic fine."}
            </span>
          </div>
        )}

        {traceMutation.data && (
          <div
            className={`rounded-md border px-4 py-3 text-sm ${
              traceMutation.data.matched
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-amber-200 bg-amber-50 text-amber-900"
            }`}
          >
            {traceMutation.data.matched && traceMutation.data.lesson ? (
              <div className="space-y-1">
                <p className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Match found for {traceMutation.data.vehicle.code}
                </p>
                <p className="text-xs">
                  Instructor: <strong>{traceMutation.data.lesson.instructor_name}</strong>
                  {traceMutation.data.lesson.instructor_phone
                    ? ` (${traceMutation.data.lesson.instructor_phone})`
                    : ""}
                </p>
                <p className="text-xs">
                  Learner: <strong>{traceMutation.data.lesson.learner_name}</strong> •{" "}
                  {new Date(traceMutation.data.lesson.start_time).toLocaleString("en-IN")} –{" "}
                  {new Date(traceMutation.data.lesson.end_time).toLocaleTimeString("en-IN")}
                </p>
                {traceMutation.data.saved_fine && (
                  <p className="text-xs font-medium text-emerald-700">
                    Saved challan {traceMutation.data.saved_fine.challan_no}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs">
                No active lesson found for {traceMutation.data.vehicle.code} at that exact time.
              </p>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

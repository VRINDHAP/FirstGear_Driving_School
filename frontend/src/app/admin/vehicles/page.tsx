"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Car,
  CheckCircle2,
  Plus,
  RefreshCw,
  Trash2,
  Wrench,
} from "lucide-react";
import { AddVehicleModal } from "@/components/shared/add-vehicle-modal";
import { apiRequest } from "@/lib/api-client";
import { useQueryClient } from "@tanstack/react-query";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TrafficFineTraceCard } from "@/features/admin/components/traffic-fine-trace-card";
import { VehicleLogModal } from "@/features/admin/components/vehicle-log-modal";
import {
  useAdminVehicles,
  useReassignBreakdown,
  useUpdateVehicleStatus,
} from "@/features/admin/hooks/use-admin-vehicles";
import type {
  AdminVehicleItem,
  ReassignBreakdownResult,
  VehicleStatus,
} from "@/features/admin/types";
import { formatINR } from "@/lib/utils";

function getVehicleBadgeClass(status: VehicleStatus): string {
  if (status === "AVAILABLE") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (status === "MAINTENANCE") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "BREAKDOWN") return "border-red-200 bg-red-50 text-red-700";
  return "border-slate-200 bg-slate-100 text-slate-700";
}

export default function AdminVehiclesPage() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useAdminVehicles();
  const statusMutation = useUpdateVehicleStatus();
  const reassignMutation = useReassignBreakdown();

  const [logTarget, setLogTarget] = useState<AdminVehicleItem | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [fleetMsg, setFleetMsg] = useState<string | null>(null);
  const [reassignFeedback, setReassignFeedback] = useState<ReassignBreakdownResult | null>(null);
  const [reassignError, setReassignError] = useState<string | null>(null);

  const handleRemoveVehicle = async (v: AdminVehicleItem) => {
    if (!window.confirm(`Remove ${v.code} (${v.model_name}) from the fleet?`)) return;
    setReassignError(null);
    setFleetMsg(null);
    setRemovingId(v.id);
    try {
      await apiRequest(`/vehicles/${v.id}`, { method: "DELETE" });
      setFleetMsg(`Vehicle ${v.code} removed from fleet.`);
      await queryClient.invalidateQueries({ queryKey: ["admin", "vehicles"] });
      await queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      await queryClient.invalidateQueries({ queryKey: ["scheduling", "slots"] });
    } catch (err) {
      setReassignError(err instanceof Error ? err.message : "Could not remove vehicle.");
    } finally {
      setRemovingId(null);
    }
  };

  const handleReassign = (vehicleId: string) => {
    setReassignFeedback(null);
    setReassignError(null);
    reassignMutation.mutate(
      { vehicleId },
      {
        onSuccess: (res) => setReassignFeedback(res),
        onError: (err) =>
          setReassignError(err instanceof Error ? err.message : "Reassignment failed."),
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Fleet, Breakdowns &amp; Traffic Fine Trace
          </h1>
          <p className="text-sm text-slate-500">
            Monitor cars &amp; scooters, add/remove vehicles, reassign breakdown lessons, and trace challans.
          </p>
        </div>
        <Button
          onClick={() => setAddOpen(true)}
          className="gap-1.5 bg-zinc-950 text-white hover:bg-zinc-800"
        >
          <Plus className="h-4 w-4" />
          Add Vehicle
        </Button>
      </div>

      {fleetMsg && (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{fleetMsg}</span>
        </div>
      )}

      {isLoading && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white"
              />
            ))}
          </div>
          <div className="h-64 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      )}

      {isError && (
        <div className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error instanceof Error ? error.message : "Failed to load fleet data."}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => void refetch()} className="gap-1.5 bg-white">
            <RefreshCw className="h-4 w-4" />
            Retry
          </Button>
        </div>
      )}

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Total Fleet
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {data.summary.total_vehicles}
                </CardTitle>
                <p className="text-xs text-slate-500">{data.summary.available_count} available</p>
              </CardHeader>
            </Card>
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Active Breakdowns
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-red-700">
                  {data.summary.breakdown_count}
                </CardTitle>
                <p className="text-xs text-slate-500">Need reassignment</p>
              </CardHeader>
            </Card>
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  In Maintenance
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-amber-700">
                  {data.summary.maintenance_count}
                </CardTitle>
                <p className="text-xs text-slate-500">Excluded from booking</p>
              </CardHeader>
            </Card>
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5">
                <CardDescription className="text-xs font-medium text-slate-500">
                  Doc / Service Alerts
                </CardDescription>
                <CardTitle className="text-2xl font-bold tabular-nums text-slate-900">
                  {data.summary.doc_alerts_count}
                </CardTitle>
                <p className="text-xs text-slate-500">Due within 30 days</p>
              </CardHeader>
            </Card>
          </div>

          {reassignFeedback && (
            <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <div>
                <p className="font-medium">
                  {reassignFeedback.broken_vehicle_code}: {reassignFeedback.reassigned_count}{" "}
                  lesson(s) reassigned, {reassignFeedback.unassigned_count} unassigned.
                </p>
                {reassignFeedback.reassigned.length > 0 && (
                  <p className="mt-1 text-xs">
                    {reassignFeedback.reassigned
                      .map((r) => `${r.learner_name} → ${r.to_vehicle_code}`)
                      .join(" • ")}
                  </p>
                )}
              </div>
            </div>
          )}

          {reassignError && (
            <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{reassignError}</span>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="p-5 pb-3">
                <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <AlertTriangle className="h-4 w-4 text-red-600" />
                  Breakdown Leaderboard
                </CardTitle>
                <CardDescription className="text-xs text-slate-500">
                  Vehicles with the most breakdown incidents &amp; repair spend
                </CardDescription>
              </CardHeader>
              <CardContent className="p-5 pt-2">
                {data.breakdown_leaderboard.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-4 text-sm text-slate-600">
                    <Car className="h-4 w-4 text-emerald-600" />
                    No breakdowns recorded yet.
                  </div>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {data.breakdown_leaderboard.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium text-slate-900">
                            {item.code} — {item.model_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {item.breakdown_count} breakdown(s) •{" "}
                            {formatINR(item.maintenance_cost_inr)} repair/service
                          </p>
                        </div>
                        <Badge variant="outline" className={getVehicleBadgeClass(item.status)}>
                          {item.status}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <TrafficFineTraceCard vehicles={data.vehicles} />
          </div>

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="p-5 pb-3">
              <CardTitle className="text-base font-semibold text-slate-900">Fleet Registry</CardTitle>
              <CardDescription className="text-xs text-slate-500">
                Change status, log fuel/service/breakdown, or reassign affected lessons in 1 click.
              </CardDescription>
            </CardHeader>
            {data.vehicles.length === 0 ? (
              <CardContent className="py-10 text-center text-sm text-slate-500">
                No vehicles in fleet yet.
              </CardContent>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-y border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                    <tr>
                      <th className="px-5 py-3">Vehicle</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3">Upcoming</th>
                      <th className="px-5 py-3">Docs</th>
                      <th className="px-5 py-3 text-right">Running Cost</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.vehicles.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-medium text-slate-900">
                            {v.code} — {v.model_name}
                          </p>
                          <p className="text-xs text-slate-500">
                            {v.registration_no} • {v.vehicle_kind} •{" "}
                            {v.odometer_km.toLocaleString("en-IN")} km
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <select
                            aria-label={`Status for ${v.code}`}
                            value={v.status}
                            disabled={statusMutation.isPending}
                            onChange={(e) =>
                              statusMutation.mutate({
                                vehicleId: v.id,
                                status: e.target.value as VehicleStatus,
                              })
                            }
                            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700"
                          >
                            <option value="AVAILABLE">AVAILABLE</option>
                            <option value="IN_LESSON">IN_LESSON</option>
                            <option value="MAINTENANCE">MAINTENANCE</option>
                            <option value="BREAKDOWN">BREAKDOWN</option>
                          </select>
                        </td>
                        <td className="px-5 py-3.5 tabular-nums text-slate-700">
                          {v.upcoming_lessons_count}
                        </td>
                        <td className="px-5 py-3.5">
                          {v.doc_alerts.length > 0 ? (
                            <Badge
                              variant="outline"
                              className="border-amber-200 bg-amber-50 text-amber-700"
                            >
                              {v.doc_alerts.join(", ")}
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-emerald-200 bg-emerald-50 text-emerald-700"
                            >
                              OK
                            </Badge>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-slate-900">
                          {formatINR(v.total_cost_inr)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            {v.status === "BREAKDOWN" && v.upcoming_lessons_count > 0 && (
                              <Button
                                size="sm"
                                disabled={reassignMutation.isPending}
                                onClick={() => handleReassign(v.id)}
                                className="bg-blue-600 text-white hover:bg-blue-700"
                              >
                                1-Click Reassign
                              </Button>
                            )}
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setLogTarget(v)}
                              className="gap-1.5"
                            >
                              <Wrench className="h-3.5 w-3.5" />
                              Log
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={removingId === v.id}
                              onClick={() => void handleRemoveVehicle(v)}
                              className="gap-1 border-red-200 text-red-700 hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              {removingId === v.id ? "..." : "Remove"}
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      )}

      <VehicleLogModal vehicle={logTarget} onClose={() => setLogTarget(null)} />
      <AddVehicleModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(code) => {
          setFleetMsg(`Vehicle ${code} added to fleet.`);
          void queryClient.invalidateQueries({ queryKey: ["admin", "vehicles"] });
          void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
          void queryClient.invalidateQueries({ queryKey: ["scheduling", "slots"] });
        }}
      />
    </div>
  );
}

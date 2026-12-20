"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Bike, Car, CheckCircle2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { AddVehicleModal } from "@/components/shared/add-vehicle-modal";
import { apiRequest } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface FleetVehicle {
  id: string;
  code: string;
  registration_no: string;
  model_name: string;
  vehicle_kind: "CAR" | "SCOOTER";
  is_dual_control: boolean;
  status: "AVAILABLE" | "IN_LESSON" | "MAINTENANCE" | "BREAKDOWN";
  odometer_km: number;
  insurance_expiry: string;
  puc_expiry: string;
  next_service_due: string;
  upcoming_lessons_count: number;
  doc_alerts: string[];
}

interface FleetResponse {
  vehicles: FleetVehicle[];
  summary: {
    total: number;
    available: number;
    maintenance: number;
    breakdown: number;
    cars: number;
    scooters: number;
  };
}

function statusPillClass(status: FleetVehicle["status"]) {
  if (status === "AVAILABLE") return "bg-emerald-500/20 text-emerald-300";
  if (status === "MAINTENANCE") return "bg-amber-500/20 text-amber-300";
  if (status === "BREAKDOWN") return "bg-red-500/20 text-red-300";
  return "bg-white/15 text-white";
}

export default function StaffVehiclesPage() {
  const [data, setData] = useState<FleetResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadFleet = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg("");
    try {
      const res = await apiRequest<FleetResponse>("/vehicles");
      setData(res.data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not load vehicles.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFleet();
  }, [loadFleet]);

  const handleStatusChange = async (id: string, status: FleetVehicle["status"]) => {
    setErrorMsg("");
    setSuccessMsg("");
    setBusyId(id);
    try {
      await apiRequest(`/vehicles/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      await loadFleet();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update status.");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (v: FleetVehicle) => {
    if (!window.confirm(`Remove ${v.code} (${v.model_name}) from the fleet?`)) return;
    setErrorMsg("");
    setSuccessMsg("");
    setBusyId(v.id);
    try {
      await apiRequest(`/vehicles/${v.id}`, { method: "DELETE" });
      setSuccessMsg(`Vehicle ${v.code} removed from fleet.`);
      await loadFleet();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not remove vehicle.");
    } finally {
      setBusyId(null);
    }
  };

  const vehicles = data?.vehicles ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Vehicles &amp; Fleet</h1>
          <p className="mt-0.5 text-sm text-zinc-500">
            Add new training cars or scooters, update status, or safely remove unused vehicles.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadFleet()}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800 hover:border-zinc-950"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="fg-press inline-flex h-10 items-center gap-1.5 rounded-lg bg-zinc-950 px-4 text-xs font-bold text-white hover:bg-zinc-800"
          >
            <Plus className="h-4 w-4" />
            Add Vehicle
          </button>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {data && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Total Fleet", value: data.summary.total },
            { label: "Available", value: data.summary.available },
            { label: "Cars", value: data.summary.cars },
            { label: "Scooters", value: data.summary.scooters },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-zinc-950 bg-zinc-950 p-4 text-white">
              <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">{stat.label}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-zinc-900/90" />
          ))}
        </div>
      ) : vehicles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-sm text-zinc-500">
          No vehicles in the fleet yet. Click <strong>Add Vehicle</strong> to register one.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {vehicles.map((v) => (
            <article
              key={v.id}
              className="flex flex-col justify-between rounded-2xl border border-zinc-950 bg-zinc-950 p-5 text-white shadow-sm"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-white">
                      {v.vehicle_kind === "SCOOTER" ? <Bike className="h-4 w-4" /> : <Car className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0">
                      <h3 className="truncate text-sm font-bold text-white">{v.code}</h3>
                      <p className="truncate text-xs text-zinc-400">{v.registration_no}</p>
                    </div>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase", statusPillClass(v.status))}>
                    {v.status}
                  </span>
                </div>

                <p className="mt-3 text-sm font-medium text-zinc-100">{v.model_name}</p>
                <p className="mt-0.5 text-xs tabular-nums text-zinc-400">
                  {v.vehicle_kind} · {v.odometer_km.toLocaleString("en-IN")} km · {v.upcoming_lessons_count} upcoming
                </p>

                {v.doc_alerts.length > 0 && (
                  <p className="mt-2 inline-flex rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-amber-300">
                    {v.doc_alerts.join(" · ")}
                  </p>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-zinc-800 pt-3">
                <select
                  value={v.status}
                  disabled={busyId === v.id}
                  onChange={(e) =>
                    void handleStatusChange(v.id, e.target.value as FleetVehicle["status"])
                  }
                  aria-label={`Status for ${v.code}`}
                  className="h-8 rounded-md border border-zinc-700 bg-zinc-900 px-2 text-[11px] font-medium text-white focus:border-white focus:outline-none"
                >
                  <option value="AVAILABLE">AVAILABLE</option>
                  <option value="MAINTENANCE">MAINTENANCE</option>
                  <option value="BREAKDOWN">BREAKDOWN</option>
                </select>

                <button
                  type="button"
                  disabled={busyId === v.id}
                  onClick={() => void handleRemove(v)}
                  className="inline-flex h-8 items-center gap-1 rounded-md border border-zinc-700 bg-zinc-900 px-2.5 text-[11px] font-medium text-zinc-300 hover:border-red-500 hover:text-red-300 disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <AddVehicleModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(code) => {
          setSuccessMsg(`Vehicle ${code} added to fleet.`);
          void loadFleet();
        }}
      />
    </div>
  );
}

"use client";

import { useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAddVehicleLog } from "@/features/admin/hooks/use-admin-vehicles";
import type { AdminVehicleItem, VehicleLogKind } from "@/features/admin/types";

interface VehicleLogModalProps {
  vehicle: AdminVehicleItem | null;
  onClose: () => void;
}

export function VehicleLogModal({ vehicle, onClose }: VehicleLogModalProps) {
  const [logKind, setLogKind] = useState<VehicleLogKind>("FUEL");
  const [amount, setAmount] = useState("");
  const [odometerKm, setOdometerKm] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");

  const addLogMutation = useAddVehicleLog();

  if (!vehicle) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;

    addLogMutation.mutate(
      {
        vehicleId: vehicle.id,
        payload: {
          log_kind: logKind,
          amount: Number(amount || 0),
          odometer_km: odometerKm ? Number(odometerKm) : undefined,
          location: location.trim() || undefined,
          description: description.trim(),
        },
      },
      {
        onSuccess: () => {
          setAmount("");
          setOdometerKm("");
          setLocation("");
          setDescription("");
          onClose();
        },
      }
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Log vehicle entry"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Log Entry — {vehicle.code}
            </h2>
            <p className="text-xs text-slate-500">{vehicle.model_name}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close modal">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <label className="block space-y-1 text-xs font-medium text-slate-600">
            Log Type
            <select
              value={logKind}
              onChange={(e) => setLogKind(e.target.value as VehicleLogKind)}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-normal text-slate-900"
            >
              <option value="FUEL">Fuel</option>
              <option value="SERVICE">Service</option>
              <option value="REPAIR">Repair</option>
              <option value="BREAKDOWN">Breakdown (marks vehicle BREAKDOWN + alerts team)</option>
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Cost (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
              />
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Odometer (km)
              <input
                type="number"
                min="0"
                value={odometerKm}
                onChange={(e) => setOdometerKm(e.target.value)}
                placeholder={String(vehicle.odometer_km)}
                className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs font-medium text-slate-600">
            Location (optional)
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="e.g., Baner Road near Highway"
              className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm font-normal text-slate-900"
            />
          </label>

          <label className="block space-y-1 text-xs font-medium text-slate-600">
            Description
            <textarea
              required
              minLength={3}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe fuel fill, repair work, or breakdown issue..."
              className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm font-normal text-slate-900"
            />
          </label>

          {addLogMutation.isError && (
            <div className="flex items-center gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>
                {addLogMutation.error instanceof Error
                  ? addLogMutation.error.message
                  : "Failed to save log."}
              </span>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={addLogMutation.isPending}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {addLogMutation.isPending ? "Saving..." : "Save Log"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

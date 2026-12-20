"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Car, X } from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { cn } from "@/lib/utils";

interface AddVehicleModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (code: string) => void;
}

function futureDateStr(daysFromNow: number): string {
  return new Date(Date.now() + daysFromNow * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Reusable monochrome Add Vehicle modal used by both Admin and Staff portals.
 */
export function AddVehicleModal({ open, onClose, onCreated }: AddVehicleModalProps) {
  const [code, setCode] = useState("");
  const [registrationNo, setRegistrationNo] = useState("");
  const [modelName, setModelName] = useState("");
  const [vehicleKind, setVehicleKind] = useState<"CAR" | "SCOOTER">("CAR");
  const [isDualControl, setIsDualControl] = useState(true);
  const [odometerKm, setOdometerKm] = useState("0");
  const [insuranceExpiry, setInsuranceExpiry] = useState(() => futureDateStr(365));
  const [pucExpiry, setPucExpiry] = useState(() => futureDateStr(180));
  const [nextServiceDue, setNextServiceDue] = useState(() => futureDateStr(90));

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const resetForm = () => {
    setCode("");
    setRegistrationNo("");
    setModelName("");
    setVehicleKind("CAR");
    setIsDualControl(true);
    setOdometerKm("0");
    setInsuranceExpiry(futureDateStr(365));
    setPucExpiry(futureDateStr(180));
    setNextServiceDue(futureDateStr(90));
    setError(null);
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ code: string }>("/vehicles", {
        method: "POST",
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          registration_no: registrationNo.trim().toUpperCase(),
          model_name: modelName.trim(),
          vehicle_kind: vehicleKind,
          is_dual_control: vehicleKind === "CAR" ? isDualControl : false,
          odometer_km: Number(odometerKm) || 0,
          insurance_expiry: insuranceExpiry,
          puc_expiry: pucExpiry,
          next_service_due: nextServiceDue,
        }),
      });
      const createdCode = res.data?.code || code.trim().toUpperCase();
      resetForm();
      onCreated(createdCode);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add vehicle.");
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Add new vehicle"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
        <div className="flex items-center justify-between bg-zinc-950 px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <Car className="h-4 w-4 text-zinc-300" />
            <h2 className="text-sm font-bold">Add New Vehicle</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            aria-label="Close"
            className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {/* Vehicle Type */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-100 p-1">
            {(["CAR", "SCOOTER"] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  setVehicleKind(kind);
                  setIsDualControl(kind === "CAR");
                }}
                className={cn(
                  "fg-press h-9 rounded-lg text-xs font-semibold transition-colors",
                  vehicleKind === kind
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                )}
              >
                {kind === "CAR" ? "Car (4-Wheeler)" : "Scooter (2-Wheeler)"}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="veh-code" className="text-xs font-medium text-zinc-700">
                Fleet Code *
              </label>
              <input
                id="veh-code"
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={vehicleKind === "CAR" ? "CAR-13" : "SCOOT-07"}
                className={inputClass}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="veh-reg" className="text-xs font-medium text-zinc-700">
                Registration No. *
              </label>
              <input
                id="veh-reg"
                type="text"
                required
                value={registrationNo}
                onChange={(e) => setRegistrationNo(e.target.value)}
                placeholder="MH-12-TR-4599"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="veh-model" className="text-xs font-medium text-zinc-700">
                Model Name *
              </label>
              <input
                id="veh-model"
                type="text"
                required
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder={vehicleKind === "CAR" ? "Maruti Swift Dual-Control" : "Honda Activa 6G"}
                className={inputClass}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="veh-odo" className="text-xs font-medium text-zinc-700">
                Odometer (km)
              </label>
              <input
                id="veh-odo"
                type="number"
                min={0}
                value={odometerKm}
                onChange={(e) => setOdometerKm(e.target.value)}
                className={cn(inputClass, "tabular-nums")}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <label htmlFor="veh-ins" className="text-xs font-medium text-zinc-700">
                Insurance Expiry *
              </label>
              <input
                id="veh-ins"
                type="date"
                required
                value={insuranceExpiry}
                onChange={(e) => setInsuranceExpiry(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="veh-puc" className="text-xs font-medium text-zinc-700">
                PUC Expiry *
              </label>
              <input
                id="veh-puc"
                type="date"
                required
                value={pucExpiry}
                onChange={(e) => setPucExpiry(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="veh-svc" className="text-xs font-medium text-zinc-700">
                Next Service *
              </label>
              <input
                id="veh-svc"
                type="date"
                required
                value={nextServiceDue}
                onChange={(e) => setNextServiceDue(e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {vehicleKind === "CAR" && (
            <label className="flex items-center gap-2 text-xs font-medium text-zinc-700">
              <input
                type="checkbox"
                checked={isDualControl}
                onChange={(e) => setIsDualControl(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 accent-zinc-950"
              />
              Dual-control training car (extra brake &amp; clutch)
            </label>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-2 border-t border-zinc-100 pt-3">
            <button
              type="button"
              onClick={() => {
                resetForm();
                onClose();
              }}
              className="h-10 flex-1 rounded-lg border border-zinc-300 bg-white text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="fg-press h-10 flex-1 rounded-lg bg-zinc-950 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {submitting ? "Adding..." : "Add Vehicle"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

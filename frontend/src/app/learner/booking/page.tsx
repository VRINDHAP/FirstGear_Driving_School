"use client";

import { useState } from "react";
import {
  useAvailableSlots,
  useBookLesson,
} from "@/features/learner/hooks/use-learner-booking";
import type { AvailableSlot } from "@/features/learner/types";

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function LearnerBookingPage() {
  const [date, setDate] = useState(todayISO());
  const [vehicleType, setVehicleType] = useState<"CAR" | "SCOOTER">("CAR");
  const [femaleOnly, setFemaleOnly] = useState(false);
  const [pickupRequired, setPickupRequired] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);
  const [instructorId, setInstructorId] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const {
    data: slots,
    isLoading,
    isError,
    refetch,
  } = useAvailableSlots(date, vehicleType, femaleOnly);
  const bookLesson = useBookLesson();

  const handleSelectSlot = (slot: AvailableSlot) => {
    setSelectedSlot(slot);
    setInstructorId(slot.available_instructors[0]?.id ?? "");
    setVehicleId(slot.available_vehicles[0]?.id ?? "");
    setSuccessMsg(null);
  };

  const handleConfirmBooking = async () => {
    if (!selectedSlot || !instructorId || !vehicleId) return;
    setSuccessMsg(null);
    await bookLesson.mutateAsync({
      instructor_id: instructorId,
      vehicle_id: vehicleId,
      start_time: selectedSlot.start_time,
      duration_mins: selectedSlot.duration_mins,
      pickup_required: pickupRequired,
    });
    setSelectedSlot(null);
    setSuccessMsg("Lesson booked successfully!");
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Book a Lesson
        </h1>
        <p className="text-sm text-slate-500">
          Real-time conflict-free slots from 06:00 AM to 08:00 PM IST.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-4 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <label className="block text-xs font-medium text-slate-500">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setSelectedSlot(null);
            }}
            className="mt-1 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500">
            Vehicle Type
          </label>
          <select
            value={vehicleType}
            onChange={(e) => {
              setVehicleType(e.target.value as "CAR" | "SCOOTER");
              setSelectedSlot(null);
            }}
            className="mt-1 rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          >
            <option value="CAR">Car (45 mins)</option>
            <option value="SCOOTER">Scooter (30 mins)</option>
          </select>
        </div>

        <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={femaleOnly}
            onChange={(e) => {
              setFemaleOnly(e.target.checked);
              setSelectedSlot(null);
            }}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
          Woman instructor only
        </label>

        <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={pickupRequired}
            onChange={(e) => setPickupRequired(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
          />
          Need home pickup
        </label>
      </div>

      {successMsg && (
        <p className="rounded-md bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {successMsg}
        </p>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="h-16 animate-pulse rounded-lg border border-slate-200 bg-white" />
          <div className="h-16 animate-pulse rounded-lg border border-slate-200 bg-white" />
          <div className="h-16 animate-pulse rounded-lg border border-slate-200 bg-white" />
          <div className="h-16 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p className="font-medium">Could not load available slots.</p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-2 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
          >
            Retry
          </button>
        </div>
      ) : !slots || slots.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center shadow-sm">
          <p className="text-sm text-slate-500">
            No conflict-free slots available for this date and filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {slots.map((slot) => {
            const isSelected = selectedSlot?.start_time === slot.start_time;
            return (
              <button
                key={slot.start_time}
                type="button"
                onClick={() => handleSelectSlot(slot)}
                className={`rounded-lg border p-3 text-left shadow-sm transition ${
                  isSelected
                    ? "border-blue-600 bg-blue-50"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                <p className="text-sm font-semibold text-slate-900 tabular-nums">
                  {formatTime(slot.start_time)}
                </p>
                <p className="text-xs text-slate-500">
                  {slot.duration_mins} mins · {slot.available_instructors.length} free
                </p>
              </button>
            );
          })}
        </div>
      )}

      {selectedSlot && (
        <div className="max-w-xl space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            Confirm {formatTime(selectedSlot.start_time)} Slot
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-500">
                Instructor
              </label>
              <select
                value={instructorId}
                onChange={(e) => setInstructorId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                {selectedSlot.available_instructors.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500">
                Vehicle
              </label>
              <select
                value={vehicleId}
                onChange={(e) => setVehicleId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                {selectedSlot.available_vehicles.map((veh) => (
                  <option key={veh.id} value={veh.id}>
                    {veh.model_name} ({veh.registration_no})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {bookLesson.isError && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
              Could not book this slot. It may have just been taken.
            </p>
          )}

          <button
            type="button"
            disabled={bookLesson.isPending}
            onClick={handleConfirmBooking}
            className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {bookLesson.isPending ? "Booking..." : "Confirm Booking"}
          </button>
        </div>
      )}
    </div>
  );
}

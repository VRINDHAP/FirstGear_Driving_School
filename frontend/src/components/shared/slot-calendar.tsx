"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Car,
  CheckCircle2,
  Clock,
  MapPin,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type VehicleKind = "CAR" | "SCOOTER";

interface RecommendedAssignment {
  score: number;
  reasons: string[];
  instructor: {
    id: string;
    full_name: string;
    gender: string;
    shift: string;
  };
  vehicle: {
    id: string;
    code: string;
    model_name: string;
    registration_no: string;
  };
}

interface SlotItem {
  start_time: string;
  end_time: string;
  label: string;
  start_label: string;
  period: "MORNING" | "AFTERNOON" | "EVENING";
  duration_mins: number;
  is_past: boolean;
  available: boolean;
  available_capacity: number;
  recommended: RecommendedAssignment | null;
}

interface SlotsResponse {
  date: string;
  vehicle_kind: VehicleKind;
  duration_mins: number;
  female_only: boolean;
  slots: SlotItem[];
}

function toIstDateStr(dayOffset = 0): string {
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const d = new Date(Date.now() + istOffsetMs + dayOffset * 86_400_000);
  return d.toISOString().slice(0, 10);
}

function formatDayPill(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0));
  return {
    weekday: new Intl.DateTimeFormat("en-IN", { weekday: "short" }).format(dt),
    day: d,
    month: new Intl.DateTimeFormat("en-IN", { month: "short" }).format(dt),
  };
}

const PRESETS: { id: string; label: string; kind: VehicleKind; duration: number }[] = [
  { id: "car-45", label: "Car · 45 min", kind: "CAR", duration: 45 },
  { id: "scooter-30", label: "Scooter · 30 min", kind: "SCOOTER", duration: 30 },
  { id: "refresher-60", label: "Refresher · 60 min", kind: "CAR", duration: 60 },
];

export function SlotCalendar() {
  const queryClient = useQueryClient();

  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => toIstDateStr(i)), []);
  const [date, setDate] = useState(weekDays[0]);
  const [presetId, setPresetId] = useState("car-45");
  const [femaleOnly, setFemaleOnly] = useState(false);
  const [pickupRequired, setPickupRequired] = useState(false);
  const [pickupAddress, setPickupAddress] = useState("");
  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  const [bookedInfo, setBookedInfo] = useState<{ label: string; instructor: string; vehicle: string } | null>(null);

  const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];

  const slotsQuery = useQuery({
    queryKey: ["scheduling", "slots", date, preset.kind, preset.duration, femaleOnly],
    queryFn: async () => {
      const qs = new URLSearchParams({
        date,
        vehicle_kind: preset.kind,
        duration_mins: String(preset.duration),
        female_only: String(femaleOnly),
      });
      const res = await apiRequest<SlotsResponse>(`/scheduling/slots?${qs.toString()}`);
      return res.data;
    },
  });

  const bookMutation = useMutation({
    mutationFn: async (slot: SlotItem) => {
      const res = await apiRequest<{
        label: string;
        assignment: RecommendedAssignment;
      }>("/scheduling/assign", {
        method: "POST",
        body: JSON.stringify({
          date,
          start_time: slot.start_time,
          vehicle_kind: preset.kind,
          duration_mins: preset.duration,
          female_only: femaleOnly,
          pickup_required: pickupRequired,
          pickup_address: pickupRequired ? pickupAddress.trim() || null : null,
          book: true,
        }),
      });
      return res.data;
    },
    onSuccess: (data) => {
      setBookedInfo({
        label: data.label,
        instructor: data.assignment.instructor.full_name,
        vehicle: `${data.assignment.vehicle.code} (${data.assignment.vehicle.model_name})`,
      });
      setSelectedStart(null);
      void queryClient.invalidateQueries({ queryKey: ["scheduling", "slots"] });
      void queryClient.invalidateQueries({ queryKey: ["lessons"] });
      void queryClient.invalidateQueries({ queryKey: ["learner", "dashboard"] });
    },
  });

  const slots = slotsQuery.data?.slots ?? [];
  const selectedSlot = slots.find((s) => s.start_time === selectedStart && s.available) ?? null;

  const grouped = useMemo(
    () => [
      { key: "MORNING", title: "Morning", range: "6:00 AM – 12:00 PM", items: slots.filter((s) => s.period === "MORNING") },
      { key: "AFTERNOON", title: "Afternoon", range: "12:00 PM – 4:00 PM", items: slots.filter((s) => s.period === "AFTERNOON") },
      { key: "EVENING", title: "Evening", range: "4:00 PM – 8:00 PM", items: slots.filter((s) => s.period === "EVENING") },
    ],
    [slots]
  );

  const openSlotsCount = slots.filter((s) => s.available).length;

  return (
    <div className="space-y-6">
      {bookedInfo && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold">Lesson booked for {bookedInfo.label}</p>
            <p className="text-emerald-800">
              Auto-assigned <strong>{bookedInfo.instructor}</strong> with{" "}
              <strong>{bookedInfo.vehicle}</strong>.
            </p>
          </div>
        </div>
      )}

      {/* Controls Card: Day Strip + Filters */}
      <div className="space-y-5 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 p-1">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPresetId(p.id);
                  setSelectedStart(null);
                  setBookedInfo(null);
                }}
                className={cn(
                  "fg-press rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors",
                  presetId === p.id
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                )}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setFemaleOnly((v) => !v);
                setSelectedStart(null);
              }}
              aria-pressed={femaleOnly}
              className={cn(
                "fg-press inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors",
                femaleOnly
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
              )}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Woman instructor
            </button>

            <input
              type="date"
              value={date}
              min={weekDays[0]}
              onChange={(e) => {
                setDate(e.target.value);
                setSelectedStart(null);
              }}
              aria-label="Pick date"
              className="h-9 rounded-lg border border-zinc-300 bg-white px-2.5 text-xs font-medium text-zinc-900 focus:border-zinc-950 focus:outline-none"
            />
          </div>
        </div>

        {/* 7-Day Visual Calendar Strip */}
        <div className="grid grid-cols-7 gap-2">
          {weekDays.map((dStr, idx) => {
            const p = formatDayPill(dStr);
            const active = date === dStr;
            return (
              <button
                key={dStr}
                type="button"
                onClick={() => {
                  setDate(dStr);
                  setSelectedStart(null);
                  setBookedInfo(null);
                }}
                className={cn(
                  "fg-press flex flex-col items-center rounded-xl border py-2.5 text-center transition-colors",
                  active
                    ? "border-zinc-950 bg-zinc-950 text-white shadow-sm"
                    : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 hover:bg-white"
                )}
              >
                <span className={cn("text-[10px] font-semibold uppercase tracking-wide", active ? "text-zinc-300" : "text-zinc-500")}>
                  {idx === 0 ? "Today" : p.weekday}
                </span>
                <span className="mt-0.5 text-lg font-bold tabular-nums leading-none">{p.day}</span>
                <span className={cn("mt-0.5 text-[10px]", active ? "text-zinc-300" : "text-zinc-400")}>
                  {p.month}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Slot Calendar Grid + Smart Assignment Panel */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-8">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span className="font-medium">
              <strong className="tabular-nums text-zinc-950">{openSlotsCount}</strong> open slots on{" "}
              <strong className="text-zinc-950">{date}</strong>
            </span>
            <span className="inline-flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Available
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-zinc-300" /> Full / Past
              </span>
            </span>
          </div>

          {slotsQuery.isLoading && (
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {Array.from({ length: 12 }, (_, i) => (
                <div key={i} className="h-16 animate-pulse rounded-xl border border-zinc-200 bg-white" />
              ))}
            </div>
          )}

          {slotsQuery.isError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{slotsQuery.error instanceof Error ? slotsQuery.error.message : "Could not load slots."}</span>
            </div>
          )}

          {!slotsQuery.isLoading &&
            !slotsQuery.isError &&
            grouped.map((group) => (
              <section key={group.key} className="space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <h3 className="text-sm font-bold text-zinc-950">{group.title}</h3>
                  <span className="text-xs text-zinc-400">{group.range}</span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
                  {group.items.map((slot) => {
                    const isSelected = selectedStart === slot.start_time;
                    return (
                      <button
                        key={slot.start_time}
                        type="button"
                        disabled={!slot.available}
                        onClick={() => {
                          setSelectedStart(slot.start_time);
                          setBookedInfo(null);
                          bookMutation.reset();
                        }}
                        className={cn(
                          "fg-press flex flex-col items-start rounded-xl border p-3 text-left transition-colors",
                          !slot.available && "cursor-not-allowed border-zinc-100 bg-zinc-50 text-zinc-400",
                          slot.available && !isSelected && "border-zinc-200 bg-white text-zinc-950 hover:border-zinc-950",
                          isSelected && "border-zinc-950 bg-zinc-950 text-white shadow-sm"
                        )}
                      >
                        <span className="text-sm font-bold tabular-nums">{slot.start_label}</span>
                        <span
                          className={cn(
                            "mt-1 text-[11px] font-medium tabular-nums",
                            !slot.available
                              ? "text-zinc-400"
                              : isSelected
                                ? "text-zinc-300"
                                : "text-emerald-700"
                          )}
                        >
                          {slot.is_past
                            ? "Past"
                            : slot.available
                              ? `${slot.available_capacity} open`
                              : "Full"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
        </div>

        {/* Sticky Smart Assignment Recommendation Card */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-zinc-950" />
              <h3 className="text-sm font-bold text-zinc-950">Smart Assignment</h3>
            </div>

            {!selectedSlot ? (
              <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-sm text-zinc-500">
                Select any available time slot to see the best matched instructor &amp; vehicle.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-zinc-950 bg-zinc-950 p-4 text-white">
                  <p className="text-xs font-medium uppercase tracking-wider text-zinc-400">
                    Selected Slot
                  </p>
                  <p className="mt-1 flex items-center gap-2 text-lg font-bold tabular-nums">
                    <Clock className="h-4 w-4" />
                    {selectedSlot.label}
                  </p>
                  <p className="mt-0.5 text-xs text-zinc-300">
                    {date} · {selectedSlot.duration_mins} minutes
                  </p>
                </div>

                {selectedSlot.recommended && (
                  <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm">
                    <div className="flex items-start gap-2.5">
                      <UserCheck className="mt-0.5 h-4 w-4 shrink-0 text-zinc-700" />
                      <div>
                        <p className="text-[11px] font-medium uppercase text-zinc-500">Instructor</p>
                        <p className="font-semibold text-zinc-950">
                          {selectedSlot.recommended.instructor.full_name}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <Car className="mt-0.5 h-4 w-4 shrink-0 text-zinc-700" />
                      <div>
                        <p className="text-[11px] font-medium uppercase text-zinc-500">Vehicle</p>
                        <p className="font-semibold text-zinc-950">
                          {selectedSlot.recommended.vehicle.code} ·{" "}
                          {selectedSlot.recommended.vehicle.model_name}
                        </p>
                      </div>
                    </div>

                    {selectedSlot.recommended.reasons.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 border-t border-zinc-200 pt-2.5">
                        {selectedSlot.recommended.reasons.map((r) => (
                          <span
                            key={r}
                            className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-xs font-medium text-zinc-700">
                    <input
                      type="checkbox"
                      checked={pickupRequired}
                      onChange={(e) => setPickupRequired(e.target.checked)}
                      className="rounded border-zinc-300"
                    />
                    <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                    Request home pick-up
                  </label>
                  {pickupRequired && (
                    <input
                      type="text"
                      value={pickupAddress}
                      onChange={(e) => setPickupAddress(e.target.value)}
                      placeholder="Leave blank to use saved pickup address"
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
                    />
                  )}
                </div>

                {bookMutation.isError && (
                  <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{bookMutation.error.message}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={bookMutation.isPending}
                  onClick={() => bookMutation.mutate(selectedSlot)}
                  className="fg-press h-11 w-full rounded-lg bg-zinc-950 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
                >
                  {bookMutation.isPending ? "Booking..." : "Confirm & Book Lesson"}
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

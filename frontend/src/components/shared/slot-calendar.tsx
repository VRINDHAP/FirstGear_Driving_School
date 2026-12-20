"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  FileDown,
  Lock,
  MapPin,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import {
  LearnerPayModal,
  type LearnerPayTarget,
} from "@/features/learner/components/learner-pay-modal";
import { apiRequest } from "@/lib/api-client";
import { downloadQuotationPdf } from "@/lib/download-pdf";
import { cn } from "@/lib/utils";

type VehicleKind = "CAR" | "SCOOTER";

type UnavailableReason =
  | "PAST"
  | "LEARNER_CONFLICT"
  | "NO_FEMALE_INSTRUCTOR"
  | "NO_INSTRUCTOR"
  | "OFF_SHIFT"
  | "INSTRUCTOR_BUSY"
  | "FULL"
  | "NO_VEHICLE"
  | null;

interface InstructorOption {
  id: string;
  full_name: string;
  gender: string;
  shift: string;
  shift_label: string;
  can_teach_car: boolean;
  can_teach_scooter: boolean;
  is_on_leave: boolean;
  eligible: boolean;
  disabled_reason: string | null;
  open_slots_count: number;
}

interface FreeInstructor {
  id: string;
  full_name: string;
  gender: string;
  shift: string;
  shift_label: string;
}

interface FreeVehicle {
  id: string;
  code: string;
  model_name: string;
  registration_no: string;
  is_primary: boolean;
}

interface SlotItem {
  start_time: string;
  end_time: string;
  label: string;
  start_label: string;
  period: "MORNING" | "AFTERNOON" | "EVENING";
  duration_mins: number;
  is_past: boolean;
  learner_conflict: boolean;
  available: boolean;
  unavailable_reason: UnavailableReason;
  available_capacity: number;
  free_instructors: FreeInstructor[];
  free_vehicles: FreeVehicle[];
}

interface AllowedPreset {
  id: string;
  label: string;
  course_name: string;
  course_code: string;
  kind: VehicleKind;
  duration: number;
  enrollment_id: string;
  lessons_remaining: number;
}

interface PaymentAccessInfo {
  total_lessons: number;
  unlocked_lessons: number;
  used_lessons: number;
  bookable_lessons_remaining: number;
  locked_lessons: number;
  paid_ratio: number;
  paid_percent: number;
  payment_status: "PAID" | "PARTIAL" | "UNPAID";
  can_book: boolean;
  block_reason: string | null;
  block_message: string | null;
}

interface InvoiceSummaryInfo {
  invoice_id: string | null;
  invoice_number: string | null;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  has_invoice: boolean;
}

interface SlotsResponse {
  date: string;
  vehicle_kind: VehicleKind;
  duration_mins: number;
  female_only: boolean;
  selected_instructor_id: string | null;
  instructors: InstructorOption[];
  slots: SlotItem[];
  learner_context: {
    pickup_address: string;
    prefers_female_instructor: boolean;
    lessons_remaining: number;
    has_active_enrollment: boolean;
    extra_lesson_fee_inr: number;
    allowed_vehicle_kinds: VehicleKind[];
    allowed_presets: AllowedPreset[];
    active_payment_access?: PaymentAccessInfo;
    active_invoice_summary?: InvoiceSummaryInfo;
    enrolled_courses: {
      enrollment_id: string;
      course_id: string | null;
      course_code: string | null;
      course_name: string;
      vehicle_kind: VehicleKind;
      duration_mins: number;
      lessons_remaining: number;
      lessons_completed: number;
      total_lessons: number;
      payment_access?: PaymentAccessInfo;
      invoice_summary?: InvoiceSummaryInfo;
    }[];
    payment_summary: {
      has_invoice: boolean;
      total_amount: number;
      amount_paid: number;
      balance_due: number;
      payment_status: "PAID" | "PARTIAL" | "UNPAID" | "NO_COURSE";
      lesson_access_status: "FULL_ACCESS" | "ACTIVE_PARTIAL" | "PAYMENT_REQUIRED" | "NO_COURSE";
    } | null;
  } | null;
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

function reasonLabel(reason: UnavailableReason): string {
  switch (reason) {
    case "PAST":
      return "Past";
    case "LEARNER_CONFLICT":
      return "Already booked";
    case "OFF_SHIFT":
      return "Off shift";
    case "INSTRUCTOR_BUSY":
      return "Busy";
    case "NO_FEMALE_INSTRUCTOR":
      return "No woman free";
    case "NO_VEHICLE":
      return "No vehicle";
    case "NO_INSTRUCTOR":
      return "No instructor";
    default:
      return "Full";
  }
}

const PRESETS: { id: string; label: string; kind: VehicleKind; duration: number }[] = [
  { id: "car-45", label: "Car · 45 min", kind: "CAR", duration: 45 },
  { id: "scooter-30", label: "Scooter · 30 min", kind: "SCOOTER", duration: 30 },
  { id: "refresher-60", label: "Refresher · 60 min", kind: "CAR", duration: 60 },
];

export function SlotCalendar() {
  const queryClient = useQueryClient();

  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, i) => toIstDateStr(i)), []);
  const maxDate = useMemo(() => toIstDateStr(30), []);

  const [date, setDate] = useState(weekDays[0]);
  const [presetId, setPresetId] = useState<string>("");
  const [femaleOnly, setFemaleOnly] = useState<boolean | null>(null); // null = use saved profile preference once loaded
  const [selectedInstructorFilter, setSelectedInstructorFilter] = useState<string>("");

  const [selectedStart, setSelectedStart] = useState<string | null>(null);
  const [chosenInstructorId, setChosenInstructorId] = useState<string>("");
  const [chosenVehicleId, setChosenVehicleId] = useState<string>("");
  const [pickupRequired, setPickupRequired] = useState(false);
  const [pickupAddress, setPickupAddress] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [payTarget, setPayTarget] = useState<LearnerPayTarget | null>(null);
  const [paySuccessBanner, setPaySuccessBanner] = useState<string | null>(null);
  const [bookedInfo, setBookedInfo] = useState<{
    label: string;
    instructor: string;
    vehicle: string;
    isExtra: boolean;
  } | null>(null);

  // Use enrolled course presets once known; otherwise fall back to full list temporarily.
  const activePresetHint = PRESETS.find((p) => p.id === presetId) ?? null;

  const slotsQuery = useQuery({
    queryKey: [
      "scheduling",
      "slots",
      date,
      activePresetHint?.kind ?? "auto",
      activePresetHint?.duration ?? 0,
      femaleOnly === null ? "auto" : femaleOnly,
      selectedInstructorFilter,
    ],
    queryFn: async () => {
      const qs = new URLSearchParams({
        date,
        vehicle_kind: activePresetHint?.kind ?? "CAR",
      });
      if (activePresetHint?.duration) {
        qs.set("duration_mins", String(activePresetHint.duration));
      }
      if (femaleOnly !== null) qs.set("female_only", String(femaleOnly));
      if (selectedInstructorFilter) qs.set("instructor_id", selectedInstructorFilter);
      const res = await apiRequest<SlotsResponse>(`/scheduling/slots?${qs.toString()}`);
      return res.data;
    },
  });

  const effectiveFemaleOnly =
    femaleOnly !== null
      ? femaleOnly
      : Boolean(slotsQuery.data?.learner_context?.prefers_female_instructor);

  const instructors = slotsQuery.data?.instructors ?? [];
  const slots = slotsQuery.data?.slots ?? [];
  const learnerCtx = slotsQuery.data?.learner_context ?? null;

  // Only show presets matching the learner's enrolled course(s).
  const availablePresets = useMemo(() => {
    const enrolledPresets = learnerCtx?.allowed_presets ?? [];
    if (enrolledPresets.length > 0) return enrolledPresets;
    return PRESETS.map((p) => ({
      ...p,
      course_name: p.label,
      course_code: p.id,
      enrollment_id: "",
      lessons_remaining: 0,
    }));
  }, [learnerCtx?.allowed_presets]);

  const preset =
    availablePresets.find((p) => p.id === presetId) ?? availablePresets[0];

  // Align selected presetId once enrolled courses load from backend.
  useEffect(() => {
    if (availablePresets.length === 0) return;
    if (!availablePresets.some((p) => p.id === presetId)) {
      setPresetId(availablePresets[0].id);
    }
  }, [availablePresets, presetId]);

  const handleDownloadQuote = async () => {
    setLocalError(null);
    setQuoteBusy(true);
    try {
      await downloadQuotationPdf();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : "Could not download quotation.");
    } finally {
      setQuoteBusy(false);
    }
  };

  // Pre-fill saved pickup address once loaded (if user hasn't typed one yet).
  useEffect(() => {
    if (learnerCtx?.pickup_address && !pickupAddress) {
      setPickupAddress(learnerCtx.pickup_address);
    }
  }, [learnerCtx?.pickup_address, pickupAddress]);

  // If the selected instructor filter is no longer eligible (e.g. switched Car -> Scooter or toggled Woman only), clear it.
  useEffect(() => {
    if (!selectedInstructorFilter || slotsQuery.isLoading) return;
    const stillValid = instructors.some(
      (i) => i.id === selectedInstructorFilter && i.eligible
    );
    if (!stillValid) {
      setSelectedInstructorFilter("");
      setSelectedStart(null);
    }
  }, [instructors, selectedInstructorFilter, slotsQuery.isLoading]);

  const selectedSlot = useMemo(
    () => slots.find((s) => s.start_time === selectedStart && s.available) ?? null,
    [slots, selectedStart]
  );

  // Sync default instructor & vehicle choice whenever the selected slot changes.
  useEffect(() => {
    if (!selectedSlot) {
      setChosenInstructorId("");
      setChosenVehicleId("");
      return;
    }
    const instExists = selectedSlot.free_instructors.some((i) => i.id === chosenInstructorId);
    if (!instExists) {
      const preferred =
        selectedSlot.free_instructors.find((i) => i.id === selectedInstructorFilter) ??
        selectedSlot.free_instructors[0];
      setChosenInstructorId(preferred?.id ?? "");
    }
    const vehExists = selectedSlot.free_vehicles.some((v) => v.id === chosenVehicleId);
    if (!vehExists) {
      const preferredVeh =
        selectedSlot.free_vehicles.find((v) => v.is_primary) ?? selectedSlot.free_vehicles[0];
      setChosenVehicleId(preferredVeh?.id ?? "");
    }
  }, [selectedSlot, selectedInstructorFilter, chosenInstructorId, chosenVehicleId]);

  const bookMutation = useMutation({
    mutationFn: async (slot: SlotItem) => {
      const res = await apiRequest<{
        label: string;
        lesson: { is_extra_lesson: boolean };
        assignment: {
          instructor: { id: string; full_name: string };
          vehicle: { id: string; code: string; model_name: string };
        };
      }>("/scheduling/assign", {
        method: "POST",
        body: JSON.stringify({
          date,
          start_time: slot.start_time,
          vehicle_kind: preset.kind,
          duration_mins: preset.duration,
          female_only: effectiveFemaleOnly,
          instructor_id: chosenInstructorId || null,
          vehicle_id: chosenVehicleId || null,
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
        isExtra: Boolean(data.lesson.is_extra_lesson),
      });
      setSelectedStart(null);
      setLocalError(null);
      void queryClient.invalidateQueries({ queryKey: ["scheduling", "slots"] });
      void queryClient.invalidateQueries({ queryKey: ["lessons"] });
      void queryClient.invalidateQueries({ queryKey: ["learner", "dashboard"] });
    },
    onError: () => {
      // Refresh availability immediately in case another learner took the slot.
      void queryClient.invalidateQueries({ queryKey: ["scheduling", "slots"] });
    },
  });

  const handleConfirm = () => {
    setLocalError(null);
    if (!selectedSlot) return;
    if (!chosenInstructorId) {
      setLocalError("Please choose an instructor for this time slot.");
      return;
    }
    if (!chosenVehicleId) {
      setLocalError("Please choose a vehicle for this time slot.");
      return;
    }
    if (pickupRequired && !pickupAddress.trim()) {
      setLocalError("Enter a pick-up address or uncheck home pick-up.");
      return;
    }
    bookMutation.mutate(selectedSlot);
  };

  const grouped = useMemo(
    () => [
      { key: "MORNING", title: "Morning", range: "6:00 AM – 12:00 PM", items: slots.filter((s) => s.period === "MORNING") },
      { key: "AFTERNOON", title: "Afternoon", range: "12:00 PM – 4:00 PM", items: slots.filter((s) => s.period === "AFTERNOON") },
      { key: "EVENING", title: "Evening", range: "4:00 PM – 8:00 PM", items: slots.filter((s) => s.period === "EVENING") },
    ],
    [slots]
  );

  const openSlotsCount = slots.filter((s) => s.available).length;
  const eligibleInstructorCount = instructors.filter((i) => i.eligible).length;
  const paymentAccess = learnerCtx?.active_payment_access ?? null;
  const invoiceSummary = learnerCtx?.active_invoice_summary ?? null;
  const bookingLockedByPayment = Boolean(
    learnerCtx && paymentAccess && !paymentAccess.can_book
  );
  const isExtraLesson =
    learnerCtx !== null &&
    paymentAccess?.payment_status === "PAID" &&
    (!learnerCtx.has_active_enrollment || learnerCtx.lessons_remaining <= 0);

  return (
    <div className="space-y-6">
      {paySuccessBanner && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <span>{paySuccessBanner}</span>
        </div>
      )}

      {bookedInfo && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>
            <p className="font-semibold">Lesson booked for {bookedInfo.label}</p>
            <p className="text-emerald-800">
              Instructor: <strong>{bookedInfo.instructor}</strong> · Vehicle:{" "}
              <strong>{bookedInfo.vehicle}</strong>
              {bookedInfo.isExtra ? " (Extra paid lesson)" : ""}
            </p>
          </div>
        </div>
      )}

      {/* Compact Black Course Fee & Payment Access Strip */}
      {learnerCtx && learnerCtx.enrolled_courses.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-zinc-950 bg-zinc-950 p-4 text-white shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
              Your Enrolled Course{learnerCtx.enrolled_courses.length > 1 ? "s" : ""}
            </p>
            <p className="text-sm font-bold text-white">
              {learnerCtx.enrolled_courses.map((c) => c.course_name).join("  ·  ")}
            </p>
            {learnerCtx.payment_summary && learnerCtx.payment_summary.total_amount > 0 && (
              <p className="text-xs text-zinc-300 tabular-nums">
                Paid:{" "}
                <strong className="text-emerald-300">
                  ₹{learnerCtx.payment_summary.amount_paid.toLocaleString("en-IN")}
                </strong>{" "}
                / ₹{learnerCtx.payment_summary.total_amount.toLocaleString("en-IN")}
                {paymentAccess && (
                  <>
                    {" "}
                    · Unlocked:{" "}
                    <strong className="text-white">
                      {paymentAccess.unlocked_lessons}/{paymentAccess.total_lessons}
                    </strong>{" "}
                    ({paymentAccess.bookable_lessons_remaining} left to book)
                  </>
                )}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {invoiceSummary && invoiceSummary.has_invoice && invoiceSummary.balance_due > 0.01 && (
              <button
                type="button"
                onClick={() =>
                  setPayTarget({
                    invoiceId: invoiceSummary.invoice_id ?? undefined,
                    invoiceNumber: invoiceSummary.invoice_number ?? undefined,
                    totalAmount: invoiceSummary.total_amount,
                    amountPaid: invoiceSummary.amount_paid,
                    balanceDue: invoiceSummary.balance_due,
                  })
                }
                className="fg-press inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-white px-3.5 text-xs font-bold text-zinc-950 hover:bg-zinc-200"
              >
                <CreditCard className="h-3.5 w-3.5" />
                Pay Now
              </button>
            )}
            <button
              type="button"
              disabled={quoteBusy}
              onClick={() => void handleDownloadQuote()}
              className="fg-press inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 text-xs font-semibold text-zinc-100 hover:border-zinc-500 disabled:opacity-60"
            >
              <FileDown className="h-3.5 w-3.5" />
              {quoteBusy ? "Generating..." : "Quotation PDF"}
            </button>
          </div>
        </div>
      )}

      {/* Mandatory Payment Gate Banner */}
      {bookingLockedByPayment && paymentAccess && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold">
                {paymentAccess.payment_status === "UNPAID"
                  ? "Payment required to unlock lesson booking"
                  : "All lessons unlocked by your partial payment are used"}
              </p>
              <p className="mt-0.5 text-xs text-amber-900">{paymentAccess.block_message}</p>
            </div>
          </div>
          {invoiceSummary && invoiceSummary.has_invoice && invoiceSummary.balance_due > 0.01 && (
            <button
              type="button"
              onClick={() =>
                setPayTarget({
                  invoiceId: invoiceSummary.invoice_id ?? undefined,
                  invoiceNumber: invoiceSummary.invoice_number ?? undefined,
                  totalAmount: invoiceSummary.total_amount,
                  amountPaid: invoiceSummary.amount_paid,
                  balanceDue: invoiceSummary.balance_due,
                })
              }
              className="fg-press inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-zinc-950 px-4 text-xs font-bold text-white hover:bg-zinc-800"
            >
              <CreditCard className="h-4 w-4" />
              Pay Now (Partial / Full)
            </button>
          )}
        </div>
      )}

      {/* Step 1: Lesson Type & Date Selector (filtered strictly to enrolled courses) */}
      <div className="space-y-5 rounded-2xl border border-zinc-300/90 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {availablePresets.length === 1 ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-zinc-950 bg-zinc-950 px-4 py-2 text-xs font-semibold text-white">
              <span>{availablePresets[0].label}</span>
              {availablePresets[0].course_name !== availablePresets[0].label && (
                <span className="text-zinc-300">· {availablePresets[0].course_name}</span>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 p-1">
              {availablePresets.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setPresetId(p.id);
                    setSelectedStart(null);
                    setBookedInfo(null);
                    setLocalError(null);
                  }}
                  className={cn(
                    "fg-press rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors",
                    preset.id === p.id
                      ? "bg-zinc-950 text-white shadow-sm"
                      : "text-zinc-600 hover:text-zinc-950"
                  )}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {learnerCtx && (
              <span
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold tabular-nums",
                  isExtraLesson
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                )}
              >
                {isExtraLesson
                  ? `Extra lesson: ₹${learnerCtx.extra_lesson_fee_inr}`
                  : `${learnerCtx.lessons_remaining} lesson(s) left`}
              </span>
            )}

            <input
              type="date"
              value={date}
              min={weekDays[0]}
              max={maxDate}
              onChange={(e) => {
                if (!e.target.value) return;
                setDate(e.target.value);
                setSelectedStart(null);
                setBookedInfo(null);
                setLocalError(null);
              }}
              aria-label="Pick lesson date"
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
                  setLocalError(null);
                }}
                className={cn(
                  "fg-press flex flex-col items-center rounded-xl border py-2.5 text-center transition-colors",
                  active
                    ? "border-zinc-950 bg-zinc-950 text-white shadow-sm"
                    : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400 hover:bg-white"
                )}
              >
                <span
                  className={cn(
                    "text-[10px] font-semibold uppercase tracking-wide",
                    active ? "text-zinc-300" : "text-zinc-500"
                  )}
                >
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

      {/* Step 2: Direct Instructor Selection */}
      <section className="space-y-3 rounded-2xl border border-zinc-300/90 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-zinc-950">
              <Users className="h-4 w-4 text-zinc-700" />
              Choose Instructor
            </h2>
            <p className="text-xs text-zinc-500">
              Filter for woman instructors or pick a specific instructor to see only their open times.
            </p>
          </div>

          <div className="flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-100 p-1">
            <button
              type="button"
              onClick={() => {
                setFemaleOnly(false);
                setSelectedInstructorFilter("");
                setSelectedStart(null);
              }}
              aria-pressed={!effectiveFemaleOnly}
              className={cn(
                "fg-press rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                !effectiveFemaleOnly ? "bg-zinc-950 text-white" : "text-zinc-600 hover:text-zinc-950"
              )}
            >
              All Instructors
            </button>
            <button
              type="button"
              onClick={() => {
                setFemaleOnly(true);
                setSelectedStart(null);
              }}
              aria-pressed={effectiveFemaleOnly}
              className={cn(
                "fg-press inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                effectiveFemaleOnly ? "bg-zinc-950 text-white" : "text-zinc-600 hover:text-zinc-950"
              )}
            >
              <UserCheck className="h-3.5 w-3.5" />
              Woman Instructors
            </button>
          </div>
        </div>

        {!slotsQuery.isLoading && eligibleInstructorCount === 0 ? (
          <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
            {effectiveFemaleOnly
              ? `No woman instructors are available for ${preset.kind.toLowerCase()} lessons right now. Switch to "All Instructors" or try the other lesson type.`
              : `No instructors are currently available for ${preset.kind.toLowerCase()} lessons.`}
          </div>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <button
              type="button"
              onClick={() => {
                setSelectedInstructorFilter("");
                setSelectedStart(null);
              }}
              className={cn(
                "fg-press flex flex-col items-start rounded-xl border p-3 text-left transition-colors",
                selectedInstructorFilter === ""
                  ? "border-zinc-950 bg-zinc-950 text-white shadow-sm"
                  : "border-zinc-200 bg-zinc-50 text-zinc-900 hover:border-zinc-500 hover:bg-white"
              )}
            >
              <span className="text-xs font-bold">Any available instructor</span>
              <span
                className={cn(
                  "mt-1 text-[11px]",
                  selectedInstructorFilter === "" ? "text-zinc-300" : "text-zinc-500"
                )}
              >
                {effectiveFemaleOnly ? "Woman instructors only · " : ""}
                Choose when picking slot
              </span>
            </button>

            {instructors.map((inst) => {
              const selected = selectedInstructorFilter === inst.id;
              return (
                <button
                  key={inst.id}
                  type="button"
                  disabled={!inst.eligible}
                  onClick={() => {
                    setSelectedInstructorFilter(inst.id);
                    setSelectedStart(null);
                  }}
                  className={cn(
                    "fg-press flex flex-col items-start rounded-xl border p-3 text-left transition-colors",
                    !inst.eligible && "cursor-not-allowed border-zinc-100 bg-zinc-50 text-zinc-400",
                    inst.eligible &&
                      !selected &&
                      "border-zinc-200 bg-white text-zinc-950 hover:border-zinc-950",
                    selected && "border-zinc-950 bg-zinc-950 text-white shadow-sm"
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="truncate text-xs font-bold">{inst.full_name}</span>
                    {inst.gender === "FEMALE" && (
                      <span
                        className={cn(
                          "shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase",
                          selected
                            ? "bg-white/20 text-white"
                            : "border border-zinc-200 bg-zinc-100 text-zinc-700"
                        )}
                      >
                        Woman
                      </span>
                    )}
                  </div>
                  <span
                    className={cn(
                      "mt-1 text-[11px]",
                      !inst.eligible
                        ? "text-zinc-400"
                        : selected
                          ? "text-zinc-300"
                          : "text-zinc-500"
                    )}
                  >
                    {inst.shift_label} ·{" "}
                    {[inst.can_teach_car && "Car", inst.can_teach_scooter && "Scooter"]
                      .filter(Boolean)
                      .join(" & ")}
                  </span>
                  <span
                    className={cn(
                      "mt-1 text-[10px] font-semibold tabular-nums",
                      !inst.eligible
                        ? "text-amber-700"
                        : selected
                          ? "text-emerald-300"
                          : inst.open_slots_count > 0
                            ? "text-emerald-700"
                            : "text-zinc-400"
                    )}
                  >
                    {inst.disabled_reason
                      ? inst.disabled_reason
                      : inst.open_slots_count > 0
                        ? `${inst.open_slots_count} open slot(s)`
                        : "Fully booked today"}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Step 3: Time Slot Grid + Confirmation Panel */}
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
                <span className="h-2 w-2 rounded-full bg-zinc-300" /> Unavailable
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
              <span>
                {slotsQuery.error instanceof Error
                  ? slotsQuery.error.message
                  : "Could not load available slots."}
              </span>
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
                          setLocalError(null);
                          bookMutation.reset();
                        }}
                        className={cn(
                          "fg-press flex flex-col items-start rounded-xl border p-3 text-left transition-colors",
                          !slot.available &&
                            "cursor-not-allowed border-zinc-200/70 bg-zinc-50 text-zinc-400",
                          slot.available &&
                            !isSelected &&
                            "border-zinc-300/90 bg-white text-zinc-950 hover:border-zinc-950",
                          isSelected && "border-zinc-950 bg-zinc-950 text-white shadow-sm"
                        )}
                      >
                        <span className="text-sm font-bold tabular-nums">{slot.start_label}</span>
                        <span
                          className={cn(
                            "mt-1 text-[11px] font-medium tabular-nums",
                            !slot.available
                              ? slot.learner_conflict
                                ? "text-amber-700"
                                : "text-zinc-400"
                              : isSelected
                                ? "text-zinc-300"
                                : "text-emerald-700"
                          )}
                        >
                          {slot.available
                            ? `${slot.free_instructors.length} instructor(s)`
                            : reasonLabel(slot.unavailable_reason)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
        </div>

        {/* Sticky Booking Confirmation Panel */}
        <aside className="lg:col-span-4">
          <div className="sticky top-20 rounded-2xl border border-zinc-300/90 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <User className="h-4 w-4 text-zinc-950" />
              <h3 className="text-sm font-bold text-zinc-950">Confirm Booking</h3>
            </div>

            {!selectedSlot ? (
              <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-6 text-center text-sm text-zinc-500">
                Select any available time slot to pick your instructor and vehicle.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl border border-zinc-950 bg-zinc-950 p-4 text-white">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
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

                {/* Explicit Instructor Selector */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="book-instructor"
                    className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-zinc-500" />
                    Instructor
                  </label>
                  <select
                    id="book-instructor"
                    value={chosenInstructorId}
                    onChange={(e) => setChosenInstructorId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-950 focus:border-zinc-950 focus:outline-none"
                  >
                    {selectedSlot.free_instructors.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.full_name}
                        {inst.gender === "FEMALE" ? " (Woman)" : ""} · {inst.shift_label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Explicit Vehicle Selector */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="book-vehicle"
                    className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700"
                  >
                    <Car className="h-3.5 w-3.5 text-zinc-500" />
                    Vehicle
                  </label>
                  <select
                    id="book-vehicle"
                    value={chosenVehicleId}
                    onChange={(e) => setChosenVehicleId(e.target.value)}
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-950 focus:border-zinc-950 focus:outline-none"
                  >
                    {selectedSlot.free_vehicles.map((veh) => (
                      <option key={veh.id} value={veh.id}>
                        {veh.code} · {veh.model_name}
                        {veh.is_primary ? " (Your usual car)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Home Pick-up Option */}
                <div className="space-y-2 border-t border-zinc-200 pt-3">
                  <label className="flex items-center gap-2 text-xs font-medium text-zinc-700">
                    <input
                      type="checkbox"
                      checked={pickupRequired}
                      onChange={(e) => {
                        setPickupRequired(e.target.checked);
                        setLocalError(null);
                      }}
                      className="rounded border-zinc-300 accent-zinc-950"
                    />
                    <MapPin className="h-3.5 w-3.5 text-zinc-500" />
                    Request home pick-up
                  </label>
                  {pickupRequired && (
                    <input
                      type="text"
                      value={pickupAddress}
                      onChange={(e) => {
                        setPickupAddress(e.target.value);
                        setLocalError(null);
                      }}
                      placeholder="Enter your pick-up address"
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
                    />
                  )}
                </div>

                {isExtraLesson && learnerCtx && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Your regular course quota is 0. This lesson will be recorded as an extra paid
                    lesson (₹{learnerCtx.extra_lesson_fee_inr}).
                  </div>
                )}

                {(localError || bookMutation.isError) && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{localError ?? bookMutation.error?.message}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={bookMutation.isPending || bookingLockedByPayment}
                  onClick={handleConfirm}
                  className="fg-press h-11 w-full rounded-lg bg-zinc-950 text-sm font-semibold text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-600"
                >
                  {bookingLockedByPayment
                    ? "Complete Payment to Book"
                    : bookMutation.isPending
                      ? "Booking..."
                      : "Confirm & Book Lesson"}
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      <LearnerPayModal
        open={Boolean(payTarget)}
        target={payTarget}
        onClose={() => setPayTarget(null)}
        onSuccess={({ amount, status }) => {
          setPaySuccessBanner(
            status === "PAID"
              ? `Payment of ₹${amount.toLocaleString("en-IN")} received! All course lessons are now unlocked for booking.`
              : `Partial payment of ₹${amount.toLocaleString("en-IN")} received! Your unlocked lesson count has been updated immediately.`
          );
        }}
      />
    </div>
  );
}

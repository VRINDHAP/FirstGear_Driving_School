"use client";

import { useMemo } from "react";
import { Calendar, Clock, Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface LessonTimePickerProps {
  /** Local datetime string: "YYYY-MM-DDTHH:mm" */
  startTime: string;
  /** Local datetime string: "YYYY-MM-DDTHH:mm" */
  endTime: string;
  onChange: (nextStart: string, nextEnd: string) => void;
}

const DURATION_OPTIONS = [
  { mins: 30, label: "30m · Scooter" },
  { mins: 45, label: "45m · Car" },
  { mins: 60, label: "60m · Refresher" },
];

// 30-min grid across operating hours (06:00 – 19:30)
const START_HOURS = Array.from({ length: 28 }, (_, idx) => {
  const totalMins = 6 * 60 + idx * 30;
  return totalMins;
});

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toTimeStr(totalMins: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, totalMins));
  return `${pad(Math.floor(clamped / 60))}:${pad(clamped % 60)}`;
}

function parseLocal(value: string): { date: string; mins: number } {
  if (!value || !value.includes("T")) {
    const now = new Date();
    return { date: toDateStr(now), mins: 7 * 60 };
  }
  const [date, time] = value.split("T");
  const [h, m] = time.split(":").map(Number);
  return { date, mins: (h || 0) * 60 + (m || 0) };
}

function format12h(totalMins: number): string {
  const h24 = Math.floor(totalMins / 60) % 24;
  const m = totalMins % 60;
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

function formatDayPill(dateStr: string) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return {
    weekday: new Intl.DateTimeFormat("en-IN", { weekday: "short" }).format(dt),
    day: dt.getDate(),
    month: new Intl.DateTimeFormat("en-IN", { month: "short" }).format(dt),
  };
}

/**
 * Easy visual calendar & time-slot picker replacing raw datetime-local inputs.
 * Users tap a date, choose duration (30/45/60m), tap a start time, and end time updates automatically.
 */
export function LessonTimePicker({ startTime, endTime, onChange }: LessonTimePickerProps) {
  const start = parseLocal(startTime);
  const end = parseLocal(endTime);
  const durationMins = Math.max(15, end.mins - start.mins || 45);

  const dayStrip = useMemo(() => {
    const base = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      return toDateStr(d);
    });
  }, []);

  const apply = (nextDate: string, nextStartMin: number, nextDuration: number) => {
    const safeDuration = Math.max(15, Math.min(180, nextDuration));
    const safeStart = Math.max(6 * 60, Math.min(20 * 60 - 15, nextStartMin));
    const safeEnd = Math.min(20 * 60, safeStart + safeDuration);
    onChange(`${nextDate}T${toTimeStr(safeStart)}`, `${nextDate}T${toTimeStr(safeEnd)}`);
  };

  const dayLabel = formatDayPill(start.date);

  return (
    <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5">
      {/* Live Selection Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-zinc-950 px-3.5 py-2.5 text-white">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <Calendar className="h-3.5 w-3.5 text-zinc-400" />
          <span>
            {dayLabel.weekday}, {dayLabel.day} {dayLabel.month}
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs font-bold tabular-nums">
          <Clock className="h-3.5 w-3.5 text-zinc-400" />
          <span>
            {format12h(start.mins)} → {format12h(start.mins + durationMins)} ({durationMins}m)
          </span>
        </div>
      </div>

      {/* 1. Date Strip + Date Picker */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            1. Pick date
          </span>
          <input
            type="date"
            value={start.date}
            onChange={(e) => e.target.value && apply(e.target.value, start.mins, durationMins)}
            aria-label="Choose custom date"
            className="h-7 rounded-md border border-zinc-300 bg-white px-2 text-[11px] font-medium text-zinc-900 focus:border-zinc-950 focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {dayStrip.map((dStr, idx) => {
            const p = formatDayPill(dStr);
            const active = start.date === dStr;
            return (
              <button
                key={dStr}
                type="button"
                onClick={() => apply(dStr, start.mins, durationMins)}
                className={cn(
                  "fg-press flex flex-col items-center rounded-lg border py-1.5 text-center transition-colors",
                  active
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                )}
              >
                <span className={cn("text-[9px] font-semibold uppercase", active ? "text-zinc-300" : "text-zinc-400")}>
                  {idx === 0 ? "Today" : p.weekday}
                </span>
                <span className="text-sm font-bold tabular-nums leading-tight">{p.day}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Duration Quick Chips + End-Time Fine Adjust */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
            2. Duration (auto-sets end time)
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => apply(start.date, start.mins, durationMins - 15)}
              aria-label="Decrease duration by 15 minutes"
              className="flex h-6 w-6 items-center justify-center rounded border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100"
            >
              <Minus className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => apply(start.date, start.mins, durationMins + 15)}
              aria-label="Increase duration by 15 minutes"
              className="flex h-6 w-6 items-center justify-center rounded border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {DURATION_OPTIONS.map((opt) => (
            <button
              key={opt.mins}
              type="button"
              onClick={() => apply(start.date, start.mins, opt.mins)}
              className={cn(
                "fg-press rounded-lg border py-1.5 text-xs font-semibold transition-colors",
                durationMins === opt.mins
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Start Time Grid */}
      <div className="space-y-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
          3. Pick start time
        </span>
        <div className="grid max-h-36 grid-cols-4 gap-1.5 overflow-y-auto pr-1">
          {START_HOURS.map((mins) => {
            const active = start.mins === mins;
            return (
              <button
                key={mins}
                type="button"
                onClick={() => apply(start.date, mins, durationMins)}
                className={cn(
                  "fg-press rounded-md border py-1.5 text-[11px] font-semibold tabular-nums transition-colors",
                  active
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                )}
              >
                {format12h(mins)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

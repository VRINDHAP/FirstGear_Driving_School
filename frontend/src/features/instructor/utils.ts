// Surya (Instructor Portal) — small formatting helpers shared by all instructor pages.
// All times are shown in IST because the school operates in Pune.
import type { LessonType } from "@/features/instructor/types";

const IST = "Asia/Kolkata";

/** "7:15 AM" */
export function formatIstTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: IST,
  }).format(new Date(iso));
}

/** "Sat, 20 Dec" */
export function formatIstDate(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: IST,
  }).format(new Date(iso));
}

/** "Sat, 20 Dec · 7:15 AM" */
export function formatIstDateTime(iso: string): string {
  return `${formatIstDate(iso)} · ${formatIstTime(iso)}`;
}

const LESSON_KIND_LABELS: Record<LessonType, string> = {
  REGULAR: "Driving lesson",
  TRIAL: "Trial lesson",
  SIMULATOR: "Simulator",
  THEORY: "Theory class",
  EXTRA: "Extra lesson",
  REFRESHER: "Refresher",
  RTO_TEST: "RTO test",
};

export function lessonKindLabel(kind: LessonType): string {
  return LESSON_KIND_LABELS[kind] ?? kind;
}

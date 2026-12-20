/**
 * Time helpers for FirstGear (Pune).
 *
 * The school runs entirely in India Standard Time (UTC+05:30, no daylight saving),
 * but Supabase stores TIMESTAMPTZ values in UTC. A "day" or "month" for the school
 * therefore starts at 00:00 IST, which is 18:30 UTC of the previous calendar day.
 *
 * Using UTC boundaries (new Date().setUTCHours(0,0,0,0)) would show yesterday's
 * lessons as "today" between 00:00 and 05:30 IST, so always use these helpers.
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Returns the [start, end) UTC instants that bound the IST calendar day containing `now`.
 */
export function getIstDayRange(now = new Date()) {
  // Shift into "IST wall-clock" so the UTC getters read IST calendar fields.
  const istWallClock = new Date(now.getTime() + IST_OFFSET_MS);
  const istMidnightAsUtc = Date.UTC(
    istWallClock.getUTCFullYear(),
    istWallClock.getUTCMonth(),
    istWallClock.getUTCDate()
  );
  const start = new Date(istMidnightAsUtc - IST_OFFSET_MS);
  return { start, end: new Date(start.getTime() + DAY_MS) };
}

/**
 * Returns the [start, end) UTC instants for the IST calendar month containing `now`,
 * plus the "YYYY-MM" key used by the instructor_payroll table.
 */
export function getIstMonthRange(now = new Date()) {
  const istWallClock = new Date(now.getTime() + IST_OFFSET_MS);
  const year = istWallClock.getUTCFullYear();
  const month = istWallClock.getUTCMonth();

  const start = new Date(Date.UTC(year, month, 1) - IST_OFFSET_MS);
  const end = new Date(Date.UTC(year, month + 1, 1) - IST_OFFSET_MS);
  const key = `${year}-${String(month + 1).padStart(2, "0")}`;
  return { start, end, key };
}

/**
 * Formats an instant as a short IST time, e.g. "7:15 AM" (used in user-facing messages).
 */
export function formatIstTime(value) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

/**
 * Formats an instant as an IST date + time, e.g. "20 Dec, 7:15 AM".
 */
export function formatIstDateTime(value) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
}

/**
 * Parses a timestamp into a UTC Date.
 * Naive strings without a timezone offset (e.g. "2026-12-20T07:30") are interpreted
 * as IST (+05:30) rather than the server's local timezone.
 */
export function parseIstDateTime(value) {
  const raw = String(value || "").trim();
  if (!raw) return new Date(NaN);
  const hasTimezone = /(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(raw);
  if (hasTimezone) return new Date(raw);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(raw)) return new Date(`${raw}:00+05:30`);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(raw)) return new Date(`${raw}+05:30`);
  return new Date(raw);
}

/**
 * Returns the IST calendar date ("YYYY-MM-DD") and minute-of-day (0–1439) for an instant.
 */
export function getIstParts(value) {
  const dt = new Date(value);
  const istWall = new Date(dt.getTime() + IST_OFFSET_MS);
  const y = istWall.getUTCFullYear();
  const m = String(istWall.getUTCMonth() + 1).padStart(2, "0");
  const d = String(istWall.getUTCDate()).padStart(2, "0");
  return {
    dateStr: `${y}-${m}-${d}`,
    minutes: istWall.getUTCHours() * 60 + istWall.getUTCMinutes(),
  };
}

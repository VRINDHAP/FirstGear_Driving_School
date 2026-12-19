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

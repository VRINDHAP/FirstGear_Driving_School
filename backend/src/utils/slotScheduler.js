/**
 * FirstGear Driving School — Direct Lesson Slot Scheduler & Availability Engine
 *
 * Operating Hours: 06:00 – 20:00 IST (Asia/Kolkata, UTC+05:30).
 *
 * No opaque "smart assessment" — learners explicitly choose:
 *   - All eligible instructors OR Woman instructors only
 *   - Any available instructor OR a specific instructor
 *   - Any available matching vehicle OR a specific vehicle
 *
 * Hard Constraints & Edge Cases Handled:
 *  1. Excludes inactive/pending-invite accounts (`user.is_active === false`) and office staff (`staff_kind !== "INSTRUCTOR"`).
 *  2. Marks instructors on leave (`is_on_leave`) as unavailable (never silently assigns them).
 *  3. Enforces vehicle capability (`can_teach_car` / `can_teach_scooter`).
 *  4. Enforces instructor shift windows (MORNING: 06–13, EVENING: 13–20, FULL_DAY: 06–20)
 *     and distinguishes "OFF_SHIFT" from "FULL" / "BOOKED".
 *  5. Enforces `femaleOnly` strictly — never falls back to a male instructor.
 *  6. Enforces vehicle kind match & `status === "AVAILABLE"` (never assigns MAINTENANCE/BREAKDOWN).
 *  7. Prevents overlapping lessons for instructor, vehicle, AND the learner themselves.
 *  8. Marks past slots (starting <= now) as "PAST".
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;
const OPEN_HOUR_IST = 6;
const CLOSE_HOUR_IST = 20;

export const SHIFT_WINDOWS = {
  MORNING: [6 * 60, 13 * 60],
  EVENING: [13 * 60, 20 * 60],
  FULL_DAY: [6 * 60, 20 * 60],
};

export function overlaps(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

export function istMinutesToUtcDate(dateStr, totalMinutes) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return new Date(Date.UTC(y, m - 1, d, hour, minute) - IST_OFFSET_MS);
}

export function formatIstLabel(totalMinutes) {
  const h24 = Math.floor(totalMinutes / 60);
  const mm = String(totalMinutes % 60).padStart(2, "0");
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${suffix}`;
}

export function formatShiftLabel(shift) {
  if (shift === "MORNING") return "6 AM – 1 PM";
  if (shift === "EVENING") return "1 PM – 8 PM";
  return "6 AM – 8 PM";
}

function periodBucket(startMinutes) {
  if (startMinutes < 12 * 60) return "MORNING";
  if (startMinutes < 16 * 60) return "AFTERNOON";
  return "EVENING";
}

export function isActiveTeachingInstructor(inst) {
  if (!inst) return false;
  if (inst.staff_kind && inst.staff_kind !== "INSTRUCTOR") return false;
  if (inst.user && inst.user.is_active === false) return false;
  return true;
}

/**
 * Validates a direct staff/admin lesson assignment against every hard school rule:
 *   1. Valid time range on a single IST day within operating hours (06:00–20:00 IST)
 *   2. Active teaching instructor (excludes office staff & pending invites)
 *   3. Instructor is not on leave
 *   4. Slot fits within the instructor's shift window (MORNING / EVENING / FULL_DAY)
 *   5. Vehicle is AVAILABLE (not MAINTENANCE / BREAKDOWN)
 *   6. Instructor capability matches vehicle kind (CAR / SCOOTER)
 *
 * Returns `{ ok: true, durationMins }` or `{ ok: false, status, code, message }`.
 */
export function validateLessonSlotConstraints({ startTime, endTime, instructor, vehicle }) {
  const startDate = new Date(startTime);
  const endDate = new Date(endTime);
  const startMs = startDate.getTime();
  const endMs = endDate.getTime();

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs <= startMs) {
    return {
      ok: false,
      status: 400,
      code: "VALIDATION_ERROR",
      message: "Lesson end time must be after start time.",
    };
  }

  const startIst = new Date(startMs + IST_OFFSET_MS);
  const endIst = new Date(endMs + IST_OFFSET_MS);
  const sameDay =
    startIst.getUTCFullYear() === endIst.getUTCFullYear() &&
    startIst.getUTCMonth() === endIst.getUTCMonth() &&
    startIst.getUTCDate() === endIst.getUTCDate();
  const startMin = startIst.getUTCHours() * 60 + startIst.getUTCMinutes();
  const endMin = endIst.getUTCHours() * 60 + endIst.getUTCMinutes();

  if (!sameDay || startMin < OPEN_HOUR_IST * 60 || endMin > CLOSE_HOUR_IST * 60) {
    return {
      ok: false,
      status: 400,
      code: "OUTSIDE_OPERATING_HOURS",
      message: "Lessons must stay within operating hours (6:00 AM – 8:00 PM IST) on a single day.",
    };
  }

  if (!instructor) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Instructor not found." };
  }

  const instName = instructor.user?.full_name || "Selected instructor";

  if (!isActiveTeachingInstructor(instructor)) {
    return {
      ok: false,
      status: 409,
      code: "INSTRUCTOR_INACTIVE",
      message: `${instName} is not an active teaching instructor.`,
    };
  }

  if (instructor.is_on_leave) {
    return {
      ok: false,
      status: 409,
      code: "INSTRUCTOR_ON_LEAVE",
      message: `${instName} is currently marked on leave.`,
    };
  }

  const shiftKey = instructor.shift || "FULL_DAY";
  const [shiftStart, shiftEnd] = SHIFT_WINDOWS[shiftKey] || SHIFT_WINDOWS.FULL_DAY;
  if (startMin < shiftStart || endMin > shiftEnd) {
    return {
      ok: false,
      status: 409,
      code: "OUTSIDE_SHIFT",
      message: `${instName} works the ${formatShiftLabel(shiftKey)} shift (${shiftKey}). Please choose a time inside their shift.`,
    };
  }

  if (!vehicle) {
    return { ok: false, status: 404, code: "NOT_FOUND", message: "Vehicle not found." };
  }

  if (vehicle.status !== "AVAILABLE") {
    return {
      ok: false,
      status: 409,
      code: "VEHICLE_UNAVAILABLE",
      message: `${vehicle.code || "Vehicle"} is currently unavailable (${String(vehicle.status).toLowerCase()}).`,
    };
  }

  if (vehicle.vehicle_kind === "CAR" && !instructor.can_teach_car) {
    return {
      ok: false,
      status: 409,
      code: "INCOMPATIBLE_SKILL",
      message: `${instName} is not assigned to teach cars.`,
    };
  }

  if (vehicle.vehicle_kind === "SCOOTER" && !instructor.can_teach_scooter) {
    return {
      ok: false,
      status: 409,
      code: "INCOMPATIBLE_SKILL",
      message: `${instName} is not assigned to teach scooters.`,
    };
  }

  return {
    ok: true,
    durationMins: Math.round((endMs - startMs) / MIN_MS),
  };
}

/**
 * Computes candidate slots and returns every free instructor & vehicle per slot,
 * plus exact `unavailable_reason` values for clear UI feedback.
 */
export function computeDailySlots({
  dateStr,
  vehicleKind = "CAR",
  durationMins = 45,
  femaleOnly = false,
  instructorId = null,
  learnerId = null,
  instructors = [],
  vehicles = [],
  existingLessons = [],
  primaryVehicleId = null,
  now = new Date(),
}) {
  const activeLessons = existingLessons
    .filter((l) => l.status === "SCHEDULED" || l.status === "IN_PROGRESS")
    .map((l) => ({
      ...l,
      startMs: new Date(l.start_time).getTime(),
      endMs: new Date(l.end_time).getTime(),
    }));

  // Only real, active teaching instructors
  const teachingInstructors = instructors.filter(isActiveTeachingInstructor);

  // Determine the eligible instructor pool based on filters
  const eligibleInstructors = teachingInstructors.filter((inst) => {
    if (inst.is_on_leave) return false;
    if (vehicleKind === "CAR" && !inst.can_teach_car) return false;
    if (vehicleKind === "SCOOTER" && !inst.can_teach_scooter) return false;
    if (femaleOnly && inst.user?.gender !== "FEMALE") return false;
    if (instructorId && inst.id !== instructorId) return false;
    return true;
  });

  const eligibleVehicles = vehicles
    .filter((v) => v.vehicle_kind === vehicleKind && v.status === "AVAILABLE")
    .sort((a, b) => {
      if (primaryVehicleId && a.id === primaryVehicleId) return -1;
      if (primaryVehicleId && b.id === primaryVehicleId) return 1;
      return String(a.code || "").localeCompare(String(b.code || ""));
    });

  // Build instructor directory for the learner's picker UI (includes why an instructor might be unavailable).
  const instructorDirectory = teachingInstructors
    .filter((inst) => !femaleOnly || inst.user?.gender === "FEMALE")
    .map((inst) => {
      const teachesKind =
        vehicleKind === "CAR" ? Boolean(inst.can_teach_car) : Boolean(inst.can_teach_scooter);
      let disabled_reason = null;
      if (inst.is_on_leave) disabled_reason = "On leave";
      else if (!teachesKind) disabled_reason = vehicleKind === "CAR" ? "Scooter only" : "Car only";

      return {
        id: inst.id,
        full_name: inst.user?.full_name || "Instructor",
        gender: inst.user?.gender || "OTHER",
        can_teach_car: Boolean(inst.can_teach_car),
        can_teach_scooter: Boolean(inst.can_teach_scooter),
        is_on_leave: Boolean(inst.is_on_leave),
        eligible: disabled_reason === null,
        disabled_reason,
        open_slots_count: 0, // filled below
      };
    })
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      if (a.gender === "FEMALE" && b.gender !== "FEMALE") return -1;
      if (b.gender === "FEMALE" && a.gender !== "FEMALE") return 1;
      return a.full_name.localeCompare(b.full_name);
    });

  const openSlotsByInstructor = new Map();

  const slots = [];
  const startOpen = OPEN_HOUR_IST * 60;
  const closeLimit = CLOSE_HOUR_IST * 60;

  for (let startMin = startOpen; startMin + durationMins <= closeLimit; startMin += durationMins) {
    const endMin = startMin + durationMins;
    const startDate = istMinutesToUtcDate(dateStr, startMin);
    const endDate = new Date(startDate.getTime() + durationMins * MIN_MS);
    const startMs = startDate.getTime();
    const endMs = endDate.getTime();

    const isPast = startMs <= now.getTime();
    const learnerConflict = Boolean(
      learnerId &&
        activeLessons.some(
          (l) => l.learner_id === learnerId && overlaps(startMs, endMs, l.startMs, l.endMs)
        )
    );

    const onShiftInstructors = eligibleInstructors.filter((inst) => {
      const [shiftStart, shiftEnd] = SHIFT_WINDOWS[inst.shift] || SHIFT_WINDOWS.FULL_DAY;
      return startMin >= shiftStart && endMin <= shiftEnd;
    });

    const freeInstructors = onShiftInstructors.filter(
      (inst) =>
        !activeLessons.some(
          (l) => l.instructor_id === inst.id && overlaps(startMs, endMs, l.startMs, l.endMs)
        )
    );

    const freeVehicles = eligibleVehicles.filter(
      (v) =>
        !activeLessons.some(
          (l) => l.vehicle_id === v.id && overlaps(startMs, endMs, l.startMs, l.endMs)
        )
    );

    // Track per-instructor open slot counts (for the picker cards) ignoring `instructorId` filter if not set.
    if (!isPast && freeVehicles.length > 0) {
      for (const inst of freeInstructors) {
        openSlotsByInstructor.set(inst.id, (openSlotsByInstructor.get(inst.id) || 0) + 1);
      }
    }

    let unavailableReason = null;
    if (isPast) {
      unavailableReason = "PAST";
    } else if (learnerConflict) {
      unavailableReason = "LEARNER_CONFLICT";
    } else if (eligibleInstructors.length === 0) {
      unavailableReason = femaleOnly ? "NO_FEMALE_INSTRUCTOR" : "NO_INSTRUCTOR";
    } else if (onShiftInstructors.length === 0) {
      unavailableReason = "OFF_SHIFT";
    } else if (freeInstructors.length === 0) {
      unavailableReason = instructorId ? "INSTRUCTOR_BUSY" : "FULL";
    } else if (freeVehicles.length === 0) {
      unavailableReason = "NO_VEHICLE";
    }

    const available = unavailableReason === null;

    slots.push({
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      label: `${formatIstLabel(startMin)} – ${formatIstLabel(endMin)}`,
      start_label: formatIstLabel(startMin),
      period: periodBucket(startMin),
      duration_mins: durationMins,
      is_past: isPast,
      learner_conflict: learnerConflict,
      available,
      unavailable_reason: unavailableReason,
      available_capacity: available ? Math.min(freeInstructors.length, freeVehicles.length) : 0,
      free_instructors: available
        ? freeInstructors.map((inst) => ({
            id: inst.id,
            full_name: inst.user?.full_name || "Instructor",
            gender: inst.user?.gender || "OTHER",
          }))
        : [],
      free_vehicles: available
        ? freeVehicles.map((v) => ({
            id: v.id,
            code: v.code,
            model_name: v.model_name,
            registration_no: v.registration_no,
            is_primary: Boolean(primaryVehicleId && v.id === primaryVehicleId),
          }))
        : [],
    });
  }

  for (const inst of instructorDirectory) {
    inst.open_slots_count = openSlotsByInstructor.get(inst.id) || 0;
  }

  return {
    slots,
    instructors: instructorDirectory,
  };
}

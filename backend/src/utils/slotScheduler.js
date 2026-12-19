/**
 * FirstGear Driving School — Constraint-Based Slot Scheduling & Assignment Algorithm
 *
 * Operating Hours: 06:00 – 20:00 IST (Asia/Kolkata, UTC+05:30).
 *
 * Hard Constraints (MUST satisfy):
 *  1. Instructor is not on leave.
 *  2. Instructor is qualified for the vehicle kind (can_teach_car / can_teach_scooter).
 *  3. Instructor's shift covers the entire slot (MORNING: 06–13, EVENING: 13–20, FULL_DAY: 06–20).
 *  4. If femaleOnly is requested, instructor.gender === "FEMALE".
 *  5. Vehicle matches vehicleKind and has status === "AVAILABLE" (not MAINTENANCE/BREAKDOWN).
 *  6. Neither instructor nor vehicle has an overlapping active lesson (SCHEDULED / IN_PROGRESS).
 *
 * Soft Scoring (picks the BEST valid pair automatically):
 *  +40  Vehicle equals learner's primary practice car (RTO test-day consistency)
 *  +30  Instructor taught this learner most recently (continuity of skill progress)
 *   -5  Per lesson already assigned to that instructor on that day (workload balancing)
 *   -3  Per lesson already assigned to that vehicle on that day (fleet wear balancing)
 */

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;
const OPEN_HOUR_IST = 6;
const CLOSE_HOUR_IST = 20;

const SHIFT_WINDOWS = {
  MORNING: [6 * 60, 13 * 60],
  EVENING: [13 * 60, 20 * 60],
  FULL_DAY: [6 * 60, 20 * 60],
};

function overlaps(startA, endA, startB, endB) {
  return startA < endB && endA > startB;
}

function istMinutesToUtcDate(dateStr, totalMinutes) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const hour = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  return new Date(Date.UTC(y, m - 1, d, hour, minute) - IST_OFFSET_MS);
}

function formatIstLabel(totalMinutes) {
  const h24 = Math.floor(totalMinutes / 60);
  const mm = String(totalMinutes % 60).padStart(2, "0");
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${suffix}`;
}

function periodBucket(startMinutes) {
  if (startMinutes < 12 * 60) return "MORNING";
  if (startMinutes < 16 * 60) return "AFTERNOON";
  return "EVENING";
}

/**
 * Pure function that computes all candidate slots for one IST calendar day and ranks
 * valid (instructor, vehicle) pairs using the weighted scoring model.
 */
export function computeDailySlots({
  dateStr,
  vehicleKind = "CAR",
  durationMins = 45,
  femaleOnly = false,
  instructors = [],
  vehicles = [],
  existingLessons = [],
  primaryVehicleId = null,
  preferredInstructorId = null,
  now = new Date(),
}) {
  const activeLessons = existingLessons
    .filter((l) => l.status === "SCHEDULED" || l.status === "IN_PROGRESS")
    .map((l) => ({
      ...l,
      startMs: new Date(l.start_time).getTime(),
      endMs: new Date(l.end_time).getTime(),
    }));

  // Pre-compute daily load counts for balancing.
  const instructorLoad = new Map();
  const vehicleLoad = new Map();
  for (const l of activeLessons) {
    instructorLoad.set(l.instructor_id, (instructorLoad.get(l.instructor_id) || 0) + 1);
    vehicleLoad.set(l.vehicle_id, (vehicleLoad.get(l.vehicle_id) || 0) + 1);
  }

  // Filter static eligibility once.
  const eligibleInstructors = instructors.filter((inst) => {
    if (inst.is_on_leave) return false;
    if (vehicleKind === "CAR" && !inst.can_teach_car) return false;
    if (vehicleKind === "SCOOTER" && !inst.can_teach_scooter) return false;
    if (femaleOnly && inst.user?.gender !== "FEMALE") return false;
    return true;
  });

  const eligibleVehicles = vehicles.filter(
    (v) => v.vehicle_kind === vehicleKind && v.status === "AVAILABLE"
  );

  // Step size equals lesson duration (30m scooter, 45m car, 60m refresher).
  const slots = [];
  const startOpen = OPEN_HOUR_IST * 60;
  const closeLimit = CLOSE_HOUR_IST * 60;

  for (let startMin = startOpen; startMin + durationMins <= closeLimit; startMin += durationMins) {
    const endMin = startMin + durationMins;
    const startDate = istMinutesToUtcDate(dateStr, startMin);
    const endDate = new Date(startDate.getTime() + durationMins * MIN_MS);
    const startMs = startDate.getTime();
    const endMs = endDate.getTime();

    const isPast = endMs <= now.getTime();

    // Find free instructors whose shift covers [startMin, endMin].
    const freeInstructors = eligibleInstructors.filter((inst) => {
      const [shiftStart, shiftEnd] = SHIFT_WINDOWS[inst.shift] || SHIFT_WINDOWS.FULL_DAY;
      if (startMin < shiftStart || endMin > shiftEnd) return false;
      return !activeLessons.some(
        (l) => l.instructor_id === inst.id && overlaps(startMs, endMs, l.startMs, l.endMs)
      );
    });

    // Find free vehicles with no overlap.
    const freeVehicles = eligibleVehicles.filter(
      (v) => !activeLessons.some((l) => l.vehicle_id === v.id && overlaps(startMs, endMs, l.startMs, l.endMs))
    );

    // Choose optimal (instructor, vehicle) pair by weighted score.
    let bestInstructor = null;
    let bestVehicle = null;
    let bestScore = -Infinity;
    let bestReasons = [];

    if (!isPast && freeInstructors.length > 0 && freeVehicles.length > 0) {
      for (const inst of freeInstructors) {
        const iLoad = instructorLoad.get(inst.id) || 0;
        let iScore = -5 * iLoad;
        const iReasons = [];
        if (preferredInstructorId && inst.id === preferredInstructorId) {
          iScore += 30;
          iReasons.push("Same instructor");
        }
        if (iLoad === 0) iReasons.push("Light schedule");

        for (const veh of freeVehicles) {
          const vLoad = vehicleLoad.get(veh.id) || 0;
          let score = iScore - 3 * vLoad;
          const reasons = [...iReasons];
          if (primaryVehicleId && veh.id === primaryVehicleId) {
            score += 40;
            reasons.push("Same practice car");
          }

          if (score > bestScore) {
            bestScore = score;
            bestInstructor = inst;
            bestVehicle = veh;
            bestReasons = reasons;
          }
        }
      }
    }

    const availableCount = isPast ? 0 : Math.min(freeInstructors.length, freeVehicles.length);

    slots.push({
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      label: `${formatIstLabel(startMin)} – ${formatIstLabel(endMin)}`,
      start_label: formatIstLabel(startMin),
      period: periodBucket(startMin),
      duration_mins: durationMins,
      is_past: isPast,
      available: availableCount > 0,
      available_capacity: availableCount,
      free_instructors_count: isPast ? 0 : freeInstructors.length,
      free_vehicles_count: isPast ? 0 : freeVehicles.length,
      recommended: bestInstructor && bestVehicle
        ? {
            score: bestScore,
            reasons: bestReasons,
            instructor: {
              id: bestInstructor.id,
              full_name: bestInstructor.user?.full_name || "Instructor",
              gender: bestInstructor.user?.gender || "OTHER",
              shift: bestInstructor.shift,
            },
            vehicle: {
              id: bestVehicle.id,
              code: bestVehicle.code,
              model_name: bestVehicle.model_name,
              registration_no: bestVehicle.registration_no,
            },
          }
        : null,
    });
  }

  return slots;
}

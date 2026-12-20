import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeDailySlots } from "../src/utils/slotScheduler.js";
import {
  isPendingInviteHash,
  isPlaceholderEmail,
  isPlaceholderPhone,
} from "../src/modules/invites/invites.service.js";

const DATE = "2026-12-25";
const MORNING_NOW = new Date("2026-12-25T00:00:00.000Z"); // 05:30 AM IST (before 06:00 AM open)

function makeInstructors() {
  return [
    {
      id: "inst-female-car",
      staff_kind: "INSTRUCTOR",
      shift: "MORNING",
      can_teach_car: true,
      can_teach_scooter: false,
      is_on_leave: false,
      user: { full_name: "Anita Sharma", gender: "FEMALE", is_active: true },
    },
    {
      id: "inst-male-both",
      staff_kind: "INSTRUCTOR",
      shift: "FULL_DAY",
      can_teach_car: true,
      can_teach_scooter: true,
      is_on_leave: false,
      user: { full_name: "Surya Deshmukh", gender: "MALE", is_active: true },
    },
    {
      id: "inst-on-leave",
      staff_kind: "INSTRUCTOR",
      shift: "FULL_DAY",
      can_teach_car: true,
      can_teach_scooter: true,
      is_on_leave: true,
      user: { full_name: "Rohan Kale", gender: "MALE", is_active: true },
    },
    {
      id: "inst-pending",
      staff_kind: "INSTRUCTOR",
      shift: "FULL_DAY",
      can_teach_car: true,
      can_teach_scooter: true,
      is_on_leave: false,
      user: { full_name: "Pending Invite", gender: "FEMALE", is_active: false },
    },
    {
      id: "staff-office",
      staff_kind: "OFFICE",
      shift: "FULL_DAY",
      can_teach_car: false,
      can_teach_scooter: false,
      is_on_leave: false,
      user: { full_name: "Vrindha Office", gender: "FEMALE", is_active: true },
    },
  ];
}

function makeVehicles() {
  return [
    { id: "veh-car-1", code: "CAR-01", model_name: "Maruti Swift", registration_no: "MH12AA0001", vehicle_kind: "CAR", status: "AVAILABLE" },
    { id: "veh-car-down", code: "CAR-02", model_name: "Hyundai i20", registration_no: "MH12AA0002", vehicle_kind: "CAR", status: "BREAKDOWN" },
    { id: "veh-scoot-1", code: "SC-01", model_name: "Honda Activa", registration_no: "MH12SC0001", vehicle_kind: "SCOOTER", status: "AVAILABLE" },
  ];
}

describe("direct booking edge cases", () => {
  it("excludes pending invite (inactive) accounts and office staff completely", () => {
    const res = computeDailySlots({
      dateStr: DATE,
      vehicleKind: "CAR",
      durationMins: 45,
      instructors: makeInstructors(),
      vehicles: makeVehicles(),
      existingLessons: [],
      now: MORNING_NOW,
    });

    const ids = res.instructors.map((i) => i.id);
    assert.ok(!ids.includes("inst-pending"), "pending invite instructor must be hidden");
    assert.ok(!ids.includes("staff-office"), "office staff must be hidden");
    assert.ok(ids.includes("inst-female-car"));
    assert.ok(ids.includes("inst-male-both"));
    assert.ok(ids.includes("inst-on-leave"));

    const leaveRow = res.instructors.find((i) => i.id === "inst-on-leave");
    assert.equal(leaveRow.eligible, false);
    assert.equal(leaveRow.disabled_reason, "On leave");

    // Learners must never see an instructor's full shift/available window — only slots.
    for (const inst of res.instructors) {
      assert.equal("shift" in inst, false, "instructor directory must not expose shift");
      assert.equal("shift_label" in inst, false, "instructor directory must not expose shift_label");
    }
    for (const slot of res.slots) {
      for (const fi of slot.free_instructors) {
        assert.equal("shift" in fi, false, "free_instructors must not expose shift");
        assert.equal("shift_label" in fi, false, "free_instructors must not expose shift_label");
      }
    }
  });

  it("strictly filters to woman instructors and never falls back to a male instructor", () => {
    const res = computeDailySlots({
      dateStr: DATE,
      vehicleKind: "CAR",
      durationMins: 45,
      femaleOnly: true,
      instructors: makeInstructors(),
      vehicles: makeVehicles(),
      existingLessons: [],
      now: MORNING_NOW,
    });

    assert.equal(res.instructors.length, 1);
    assert.equal(res.instructors[0].id, "inst-female-car");

    // Evening slots (after 1 PM) must be OFF_SHIFT because Anita is MORNING shift only
    const eveningSlots = res.slots.filter((s) => s.period === "EVENING");
    assert.ok(eveningSlots.length > 0);
    for (const s of eveningSlots) {
      assert.equal(s.available, false);
      assert.equal(s.unavailable_reason, "OFF_SHIFT");
      assert.equal(s.free_instructors.length, 0);
    }
  });

  it("shows NO_FEMALE_INSTRUCTOR cleanly when no woman instructor teaches scooter", () => {
    const res = computeDailySlots({
      dateStr: DATE,
      vehicleKind: "SCOOTER",
      durationMins: 30,
      femaleOnly: true,
      instructors: makeInstructors(),
      vehicles: makeVehicles(),
      existingLessons: [],
      now: MORNING_NOW,
    });

    const carOnlyFemale = res.instructors.find((i) => i.id === "inst-female-car");
    assert.equal(carOnlyFemale.eligible, false);
    assert.equal(carOnlyFemale.disabled_reason, "Car only");
    assert.ok(res.slots.every((s) => !s.available && s.unavailable_reason === "NO_FEMALE_INSTRUCTOR"));
  });

  it("prevents learner double-booking and reports LEARNER_CONFLICT", () => {
    // 06:00 AM - 06:45 AM IST on 2026-12-25 = 00:30 UTC - 01:15 UTC
    const res = computeDailySlots({
      dateStr: DATE,
      vehicleKind: "CAR",
      durationMins: 45,
      learnerId: "learner-1",
      instructors: makeInstructors(),
      vehicles: makeVehicles(),
      existingLessons: [
        {
          id: "les-1",
          learner_id: "learner-1",
          instructor_id: "inst-male-both",
          vehicle_id: "veh-car-1",
          status: "SCHEDULED",
          start_time: "2026-12-25T00:30:00.000Z",
          end_time: "2026-12-25T01:15:00.000Z",
        },
      ],
      now: MORNING_NOW,
    });

    const firstSlot = res.slots[0];
    assert.equal(firstSlot.available, false);
    assert.equal(firstSlot.learner_conflict, true);
    assert.equal(firstSlot.unavailable_reason, "LEARNER_CONFLICT");
  });

  it("never lists broken-down vehicles as available options", () => {
    const res = computeDailySlots({
      dateStr: DATE,
      vehicleKind: "CAR",
      durationMins: 45,
      instructors: makeInstructors(),
      vehicles: makeVehicles(),
      existingLessons: [],
      now: MORNING_NOW,
    });

    const firstSlot = res.slots[0];
    assert.equal(firstSlot.available, true);
    assert.deepEqual(
      firstSlot.free_vehicles.map((v) => v.id),
      ["veh-car-1"]
    );
  });

  it("marks slots starting at or before now as PAST", () => {
    // 07:00 AM IST = 01:30 UTC
    const res = computeDailySlots({
      dateStr: DATE,
      vehicleKind: "CAR",
      durationMins: 45,
      instructors: makeInstructors(),
      vehicles: makeVehicles(),
      existingLessons: [],
      now: new Date("2026-12-25T01:30:00.000Z"),
    });

    assert.equal(res.slots[0].available, false); // 06:00 AM
    assert.equal(res.slots[0].unavailable_reason, "PAST");
    assert.equal(res.slots[1].available, false); // 06:45 AM
    assert.equal(res.slots[1].unavailable_reason, "PAST");
    assert.equal(res.slots[2].available, true); // 07:30 AM
  });

  it("distinguishes INSTRUCTOR_BUSY when a specific instructor is already booked", () => {
    const res = computeDailySlots({
      dateStr: DATE,
      vehicleKind: "CAR",
      durationMins: 45,
      instructorId: "inst-female-car",
      instructors: makeInstructors(),
      vehicles: makeVehicles(),
      existingLessons: [
        {
          id: "les-2",
          learner_id: "other-learner",
          instructor_id: "inst-female-car",
          vehicle_id: "veh-car-1",
          status: "SCHEDULED",
          start_time: "2026-12-25T00:30:00.000Z",
          end_time: "2026-12-25T01:15:00.000Z",
        },
      ],
      now: MORNING_NOW,
    });

    assert.equal(res.slots[0].available, false);
    assert.equal(res.slots[0].unavailable_reason, "INSTRUCTOR_BUSY");
  });
});

describe("one-time invite sentinel helpers", () => {
  it("identifies pending invite password markers and placeholders accurately", () => {
    assert.equal(isPendingInviteHash("INVITE_PENDING:abc123"), true);
    assert.equal(isPendingInviteHash("$2a$10$realbcrypthash"), false);
    assert.equal(isPlaceholderEmail("pending-123456@invite.firstgear.local"), true);
    assert.equal(isPlaceholderEmail("priya@firstgear.in"), false);
    assert.equal(isPlaceholderPhone("PENDabcdef123456"), true);
    assert.equal(isPlaceholderPhone("+919822112233"), false);
  });
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateLessonSlotConstraints } from "../src/utils/slotScheduler.js";
import { getIstParts, parseIstDateTime } from "../src/utils/time.js";

const carInstructor = {
  id: "inst-1",
  staff_kind: "INSTRUCTOR",
  shift: "MORNING",
  can_teach_car: true,
  can_teach_scooter: false,
  is_on_leave: false,
  user: { full_name: "Amit Sharma", is_active: true },
};

const carVehicle = {
  id: "veh-1",
  code: "CAR-01",
  vehicle_kind: "CAR",
  status: "AVAILABLE",
};

const scooterVehicle = {
  id: "veh-2",
  code: "SC-01",
  vehicle_kind: "SCOOTER",
  status: "AVAILABLE",
};

describe("IST datetime parsing helpers", () => {
  it("parses naive local datetime strings as IST (+05:30)", () => {
    const dt = parseIstDateTime("2026-12-20T07:30");
    assert.equal(dt.toISOString(), "2026-12-20T02:00:00.000Z");

    const parts = getIstParts(dt);
    assert.equal(parts.dateStr, "2026-12-20");
    assert.equal(parts.minutes, 7 * 60 + 30);
  });

  it("preserves explicit UTC ISO timestamps", () => {
    const dt = parseIstDateTime("2026-12-20T02:00:00.000Z");
    assert.equal(dt.toISOString(), "2026-12-20T02:00:00.000Z");
  });
});

describe("validateLessonSlotConstraints", () => {
  it("allows valid active instructor, matching available vehicle, inside shift & operating hours", () => {
    const res = validateLessonSlotConstraints({
      startTime: parseIstDateTime("2026-12-20T08:00"),
      endTime: parseIstDateTime("2026-12-20T08:45"),
      instructor: carInstructor,
      vehicle: carVehicle,
    });
    assert.equal(res.ok, true);
    assert.equal(res.durationMins, 45);
  });

  it("blocks pending-invite / inactive instructors", () => {
    const res = validateLessonSlotConstraints({
      startTime: parseIstDateTime("2026-12-20T08:00"),
      endTime: parseIstDateTime("2026-12-20T08:45"),
      instructor: { ...carInstructor, user: { full_name: "Pending", is_active: false } },
      vehicle: carVehicle,
    });
    assert.equal(res.ok, false);
    assert.equal(res.code, "INSTRUCTOR_INACTIVE");
  });

  it("blocks instructors on leave", () => {
    const res = validateLessonSlotConstraints({
      startTime: parseIstDateTime("2026-12-20T08:00"),
      endTime: parseIstDateTime("2026-12-20T08:45"),
      instructor: { ...carInstructor, is_on_leave: true },
      vehicle: carVehicle,
    });
    assert.equal(res.ok, false);
    assert.equal(res.code, "INSTRUCTOR_ON_LEAVE");
  });

  it("blocks lessons outside the instructor shift window", () => {
    const res = validateLessonSlotConstraints({
      startTime: parseIstDateTime("2026-12-20T15:00"),
      endTime: parseIstDateTime("2026-12-20T15:45"),
      instructor: carInstructor, // MORNING: 06:00–13:00
      vehicle: carVehicle,
    });
    assert.equal(res.ok, false);
    assert.equal(res.code, "OUTSIDE_SHIFT");
  });

  it("blocks lessons outside school operating hours (06:00–20:00 IST)", () => {
    const res = validateLessonSlotConstraints({
      startTime: parseIstDateTime("2026-12-20T05:15"),
      endTime: parseIstDateTime("2026-12-20T06:00"),
      instructor: { ...carInstructor, shift: "FULL_DAY" },
      vehicle: carVehicle,
    });
    assert.equal(res.ok, false);
    assert.equal(res.code, "OUTSIDE_OPERATING_HOURS");
  });

  it("blocks unavailable vehicles (maintenance / breakdown)", () => {
    const res = validateLessonSlotConstraints({
      startTime: parseIstDateTime("2026-12-20T08:00"),
      endTime: parseIstDateTime("2026-12-20T08:45"),
      instructor: carInstructor,
      vehicle: { ...carVehicle, status: "MAINTENANCE" },
    });
    assert.equal(res.ok, false);
    assert.equal(res.code, "VEHICLE_UNAVAILABLE");
  });

  it("blocks mismatched car/scooter teaching skill", () => {
    const res = validateLessonSlotConstraints({
      startTime: parseIstDateTime("2026-12-20T08:00"),
      endTime: parseIstDateTime("2026-12-20T08:45"),
      instructor: carInstructor,
      vehicle: scooterVehicle,
    });
    assert.equal(res.ok, false);
    assert.equal(res.code, "INCOMPATIBLE_SKILL");
  });
});

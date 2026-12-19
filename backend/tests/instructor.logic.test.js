// Tests for Surya's instructor business rules. Run with:  cd backend && npm test
//
// They run the real instructor.service.js against an in-memory fake database, so every
// rule documented in the service (start window, quota, rollback, double-submit …) is proven.
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { installFakeSupabase } from "./helpers/fakeSupabase.js";
import {
  getInstructorPayroll,
  reportVehicleBreakdown,
  startLesson,
  submitLessonProgress,
  updateAvailability,
} from "../src/modules/instructor/instructor.service.js";

const MIN = 60 * 1000;
const iso = (offsetMinutes) => new Date(Date.now() + offsetMinutes * MIN).toISOString();

const user = { id: "u-instr", full_name: "Surya Instructor", role: "INSTRUCTOR" };

/** Fresh dataset for every test: 1 instructor, 1 learner (+parent), 2 vehicles, 1 active course. */
function baseTables() {
  return {
    users: [
      { id: "u-instr", full_name: "Surya Instructor", role: "INSTRUCTOR", is_active: true },
      { id: "u-admin", full_name: "Owner", role: "ADMIN", is_active: true },
      { id: "u-learner", full_name: "Aarav", phone: "9876500001", role: "LEARNER", is_active: true },
      { id: "u-parent", full_name: "Aarav's Dad", role: "PARENT", is_active: true },
    ],
    instructors: [{ id: "i1", user_id: "u-instr", is_on_leave: false, hourly_rate: 300 }],
    learners: [{ id: "l1", user_id: "u-learner", parent_user_id: "u-parent", primary_vehicle_id: null }],
    vehicles: [
      { id: "v1", code: "CAR-01", registration_no: "MH-12-FG-1001", status: "AVAILABLE" },
      { id: "v2", code: "CAR-02", registration_no: "MH-12-FG-1002", status: "AVAILABLE" },
    ],
    enrollments: [
      { id: "e1", status: "ACTIVE", lessons_completed: 11, lessons_remaining: 9 },
    ],
    lessons: [],
    lesson_progress: [],
    vehicle_logs: [],
    notifications: [],
  };
}

function lesson(overrides) {
  return {
    id: "les-1",
    instructor_id: "i1",
    learner_id: "l1",
    vehicle_id: "v1",
    enrollment_id: "e1",
    lesson_kind: "REGULAR",
    status: "SCHEDULED",
    is_extra_lesson: false,
    start_time: iso(-5),
    end_time: iso(40),
    duration_mins: 45,
    pickup_required: false,
    ...overrides,
  };
}

describe("instructor business rules", () => {
  let db;
  const setup = (tables, options) => (db = installFakeSupabase(tables, options));
  afterEach(() => db?.restore());

  describe("starting a lesson", () => {
    it("starts a lesson inside its window and marks it IN_PROGRESS", async () => {
      setup({ ...baseTables(), lessons: [lesson({})] });
      const result = await startLesson(user, "les-1");
      assert.equal(result.status, "IN_PROGRESS");
      assert.equal(db.tables.lessons[0].status, "IN_PROGRESS");
    });

    it("refuses to start more than 15 minutes before the lesson", async () => {
      setup({ ...baseTables(), lessons: [lesson({ start_time: iso(120), end_time: iso(165) })] });
      await assert.rejects(() => startLesson(user, "les-1"), /Opens at/);
      assert.equal(db.tables.lessons[0].status, "SCHEDULED");
    });

    it("refuses while the instructor is on leave", async () => {
      const t = baseTables();
      t.instructors[0].is_on_leave = true;
      setup({ ...t, lessons: [lesson({})] });
      await assert.rejects(() => startLesson(user, "les-1"), /on leave/);
    });

    it("refuses when the vehicle is broken down", async () => {
      const t = baseTables();
      t.vehicles[0].status = "BREAKDOWN";
      setup({ ...t, lessons: [lesson({})] });
      await assert.rejects(() => startLesson(user, "les-1"), /reassign/);
    });

    it("refuses to teach two lessons at once", async () => {
      setup({
        ...baseTables(),
        lessons: [lesson({ id: "running", status: "IN_PROGRESS" }), lesson({ id: "next", vehicle_id: "v2" })],
      });
      await assert.rejects(() => startLesson(user, "next"), /current lesson/);
    });

    it("cannot start another instructor's lesson", async () => {
      setup({ ...baseTables(), lessons: [lesson({ instructor_id: "someone-else" })] });
      await assert.rejects(() => startLesson(user, "les-1"), /not assigned to you/);
    });
  });

  describe("completing a lesson with progress notes", () => {
    it("completes the lesson, saves ratings, computes overall and counts down the quota", async () => {
      setup({ ...baseTables(), lessons: [lesson({ status: "IN_PROGRESS" })] });
      const result = await submitLessonProgress(user, "les-1", { steering_score: 4, clutch_control_score: 2 });

      assert.equal(result.overall_rating, 3); // round((4+2)/2)
      assert.equal(result.lessons_remaining, 8);
      assert.equal(db.tables.lessons[0].status, "COMPLETED");
      assert.deepEqual(db.tables.enrollments[0], {
        id: "e1", status: "ACTIVE", lessons_completed: 12, lessons_remaining: 8,
      });

      const saved = db.tables.lesson_progress[0];
      assert.deepEqual(saved.skills_practised, ["Steering", "Clutch Control"]);
      assert.equal(saved.hill_start_score, null); // not practised → NULL, never a fake score
    });

    it("rejects a submission with no rated skills", async () => {
      setup({ ...baseTables(), lessons: [lesson({ status: "IN_PROGRESS" })] });
      await assert.rejects(() => submitLessonProgress(user, "les-1", {}), /at least one skill/);
      assert.equal(db.tables.lessons[0].status, "IN_PROGRESS");
    });

    it("never counts the same lesson twice (double submit)", async () => {
      setup({ ...baseTables(), lessons: [lesson({ status: "IN_PROGRESS" })] });
      await submitLessonProgress(user, "les-1", { steering_score: 5 });
      await assert.rejects(() => submitLessonProgress(user, "les-1", { steering_score: 5 }), /already/);
      assert.equal(db.tables.enrollments[0].lessons_completed, 12); // 11 + 1, not + 2
      assert.equal(db.tables.lesson_progress.length, 1);
    });

    it("does not consume the course quota for extra (paid) lessons", async () => {
      setup({ ...baseTables(), lessons: [lesson({ status: "IN_PROGRESS", is_extra_lesson: true })] });
      const result = await submitLessonProgress(user, "les-1", { steering_score: 3 });
      assert.equal(result.lessons_remaining, null);
      assert.equal(db.tables.enrollments[0].lessons_remaining, 9);
    });

    it("marks the course COMPLETED when the last lesson is logged", async () => {
      const t = baseTables();
      t.enrollments[0] = { id: "e1", status: "ACTIVE", lessons_completed: 19, lessons_remaining: 1 };
      setup({ ...t, lessons: [lesson({ status: "IN_PROGRESS" })] });
      const result = await submitLessonProgress(user, "les-1", { steering_score: 5 });
      assert.equal(result.course_completed, true);
      assert.equal(db.tables.enrollments[0].status, "COMPLETED");
      assert.equal(db.tables.enrollments[0].lessons_remaining, 0);
    });

    it("refuses to rate a lesson that has not started yet", async () => {
      setup({ ...baseTables(), lessons: [lesson({ start_time: iso(180), end_time: iso(225) })] });
      await assert.rejects(() => submitLessonProgress(user, "les-1", { steering_score: 3 }), /not started/);
    });

    it("rolls everything back if a later step fails (no half-completed lesson)", async () => {
      setup({ ...baseTables(), lessons: [lesson({ status: "IN_PROGRESS" })] }, { failOn: "enrollments.update" });
      await assert.rejects(() => submitLessonProgress(user, "les-1", { steering_score: 4 }));
      assert.equal(db.tables.lessons[0].status, "IN_PROGRESS"); // restored
      assert.equal(db.tables.lesson_progress.length, 0); // deleted
      assert.equal(db.tables.enrollments[0].lessons_completed, 11); // untouched
    });

    it("sets the test-day car to the one practised in MOST lessons, not just the last", async () => {
      setup({
        ...baseTables(),
        lessons: [
          lesson({ id: "old-1", status: "COMPLETED", vehicle_id: "v1", start_time: iso(-3000), end_time: iso(-2955) }),
          lesson({ id: "old-2", status: "COMPLETED", vehicle_id: "v1", start_time: iso(-2000), end_time: iso(-1955) }),
          lesson({ id: "les-1", status: "IN_PROGRESS", vehicle_id: "v2" }), // today's lesson in CAR-02
        ],
      });
      await submitLessonProgress(user, "les-1", { steering_score: 4 });
      assert.equal(db.tables.learners[0].primary_vehicle_id, "v1"); // 2 lessons in v1 beat 1 in v2
    });

    it("notifies only the learner and parent, never unrelated users", async () => {
      setup({ ...baseTables(), lessons: [lesson({ status: "IN_PROGRESS" })] });
      await submitLessonProgress(user, "les-1", { steering_score: 4 });
      const recipients = db.tables.notifications.map((n) => n.user_id).sort();
      assert.deepEqual(recipients, ["u-learner", "u-parent"]);
    });
  });

  describe("vehicle breakdown", () => {
    it("flags the vehicle, logs it, and lists only that vehicle's upcoming lessons", async () => {
      setup({
        ...baseTables(),
        lessons: [
          lesson({ id: "uses-v1", vehicle_id: "v1", start_time: iso(60), end_time: iso(105) }),
          lesson({ id: "uses-v2", vehicle_id: "v2", start_time: iso(60), end_time: iso(105) }),
          lesson({ id: "past-v1", vehicle_id: "v1", status: "COMPLETED", start_time: iso(-300), end_time: iso(-255) }),
        ],
      });
      const result = await reportVehicleBreakdown(user, "v1", { location: "Kothrud", description: "Won't start" });

      assert.equal(db.tables.vehicles[0].status, "BREAKDOWN");
      assert.equal(db.tables.vehicle_logs.length, 1);
      assert.equal(result.affected_lessons_count, 1);
      assert.equal(result.affected_lessons[0].lesson_id, "uses-v1");
      // Admin + the affected learner and parent are notified.
      const recipients = db.tables.notifications.map((n) => n.user_id);
      assert.ok(recipients.includes("u-admin"));
      assert.ok(recipients.includes("u-learner"));
      assert.ok(recipients.includes("u-parent"));
    });

    it("rejects a duplicate report for the same vehicle", async () => {
      setup(baseTables());
      await reportVehicleBreakdown(user, "v1", { location: "Gate", description: "Flat battery" });
      await assert.rejects(
        () => reportVehicleBreakdown(user, "v1", { location: "Gate", description: "Flat battery" }),
        /already reported/
      );
      assert.equal(db.tables.vehicle_logs.length, 1);
    });

    it("un-flags the vehicle if the incident log cannot be saved", async () => {
      setup(baseTables(), { failOn: "vehicle_logs.insert" });
      await assert.rejects(() =>
        reportVehicleBreakdown(user, "v1", { location: "Gate", description: "Flat battery" })
      );
      assert.equal(db.tables.vehicles[0].status, "AVAILABLE");
    });
  });

  describe("sick leave", () => {
    it("lists upcoming lessons that need reassignment and alerts the office once", async () => {
      setup({
        ...baseTables(),
        lessons: [lesson({ id: "a", start_time: iso(600), end_time: iso(645) }), lesson({ id: "b", start_time: iso(900), end_time: iso(945) })],
      });
      const result = await updateAvailability(user, { is_on_leave: true, leave_note: "Fever" });
      assert.equal(result.affected_lessons_count, 2);
      assert.equal(db.tables.instructors[0].is_on_leave, true);
      assert.equal(db.tables.notifications.filter((n) => n.user_id === "u-admin").length, 1);

      // Repeating the same request must not spam the office.
      await updateAvailability(user, { is_on_leave: true, leave_note: "Fever" });
      assert.equal(db.tables.notifications.filter((n) => n.user_id === "u-admin").length, 1);
    });

    it("cannot go on leave while a lesson is in progress", async () => {
      setup({ ...baseTables(), lessons: [lesson({ status: "IN_PROGRESS" })] });
      await assert.rejects(() => updateAvailability(user, { is_on_leave: true }), /in progress/);
      assert.equal(db.tables.instructors[0].is_on_leave, false);
    });
  });

  describe("payroll estimate", () => {
    it("pays only for completed lessons: hours × hourly rate", async () => {
      setup({
        ...baseTables(),
        lessons: [
          lesson({ id: "c1", status: "COMPLETED", duration_mins: 60, start_time: iso(-10) }),
          lesson({ id: "c2", status: "COMPLETED", duration_mins: 30, start_time: iso(-20) }),
          lesson({ id: "x", status: "CANCELLED", duration_mins: 60, start_time: iso(-30) }), // not paid
        ],
        instructor_payroll: [],
      });
      const payroll = await getInstructorPayroll(user);
      assert.equal(payroll.current_month.total_lessons, 2);
      assert.equal(payroll.current_month.total_hours, 1.5);
      assert.equal(payroll.current_month.estimated_gross, 450); // 1.5h × ₹300
    });
  });
});

// Surya (Instructor Portal) — Routes mounted at /api/v1/instructor.
//
// Every route requires a valid JWT and the INSTRUCTOR role (ADMIN is allowed so the owner
// can inspect the portal; admins without an instructor profile just get empty data).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import {
  dashboard,
  learnerHistory,
  learners,
  logProgress,
  payroll,
  pendingNotes,
  reportBreakdown,
  startLesson,
  timetable,
  toggleAvailability,
  vehicles,
} from "./instructor.controller.js";

export const instructorRoutes = Router();

instructorRoutes.use(authenticate, requireRoles("INSTRUCTOR", "ADMIN"));

// Dashboard & availability
instructorRoutes.get("/dashboard", dashboard);
instructorRoutes.patch("/availability", toggleAvailability);

// Timetable & lesson lifecycle: SCHEDULED → IN_PROGRESS (start) → COMPLETED (progress)
instructorRoutes.get("/timetable", timetable);
instructorRoutes.get("/lessons/pending-notes", pendingNotes);
instructorRoutes.post("/lessons/:lessonId/start", startLesson);
instructorRoutes.post("/lessons/:lessonId/progress", logProgress);

// Learner lookup (for substitute lessons)
instructorRoutes.get("/learners", learners);
instructorRoutes.get("/learners/:learnerId/history", learnerHistory);

// Fleet & breakdown reporting
instructorRoutes.get("/vehicles", vehicles);
instructorRoutes.post("/vehicles/:vehicleId/breakdown", reportBreakdown);

// Earnings
instructorRoutes.get("/payroll", payroll);

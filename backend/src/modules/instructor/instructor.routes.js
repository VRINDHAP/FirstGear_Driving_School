// Surya (Instructor Portal) — Routes (/api/v1/instructor/*).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import {
  dashboard,
  learnerHistory,
  learners,
  logProgress,
  payroll,
  reportBreakdown,
  startLesson,
  timetable,
  toggleAvailability,
  vehicles,
} from "./instructor.controller.js";

export const instructorRoutes = Router();

instructorRoutes.use(authenticate, requireRoles("INSTRUCTOR", "ADMIN"));

instructorRoutes.get("/dashboard", dashboard);
instructorRoutes.patch("/availability", toggleAvailability);
instructorRoutes.get("/timetable", timetable);
instructorRoutes.post("/lessons/:lessonId/start", startLesson);
instructorRoutes.post("/lessons/:lessonId/progress", logProgress);
instructorRoutes.get("/learners", learners);
instructorRoutes.get("/learners/:learnerId/history", learnerHistory);
instructorRoutes.get("/vehicles", vehicles);
instructorRoutes.post("/vehicles/:vehicleId/breakdown", reportVehicleBreakdown);
instructorRoutes.get("/payroll", payroll);

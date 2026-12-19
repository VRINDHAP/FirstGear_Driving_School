// Surya (Instructor Portal) — Routes (/api/v1/instructor/*).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import {
  dashboard,
  startLesson,
  timetable,
  toggleAvailability,
} from "./instructor.controller.js";

export const instructorRoutes = Router();

instructorRoutes.use(authenticate, requireRoles("INSTRUCTOR", "ADMIN"));

instructorRoutes.get("/dashboard", dashboard);
instructorRoutes.patch("/availability", toggleAvailability);
instructorRoutes.get("/timetable", timetable);
instructorRoutes.post("/lessons/:lessonId/start", startLesson);

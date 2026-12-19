// Vrindha (Staff / Tutor Desk) — Routes (/api/v1/staff/*).
// Routes connect each HTTP method + URL path to the right controller function.
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import {
  addAdmission,
  addEnquiry,
  addLesson,
  addPayment,
  convertEnquiry,
  dashboard,
  editAdmission,
  editLearner,
  editLesson,
  editLicenceTracking,
  getLearner,
  listAdmissions,
  listEnquiries,
  listLearners,
  listLicenceTracking,
  listPayments,
  listTimetable,
} from "./staff.controller.js";

export const staffRoutes = Router();

// Protect every /staff/* route so only logged-in STAFF or ADMIN users can access them.
staffRoutes.use(authenticate, requireRoles("STAFF", "ADMIN"));

// Staff Dashboard summary
staffRoutes.get("/dashboard", dashboard);

// Enquiries feature
staffRoutes.get("/enquiries", listEnquiries);
staffRoutes.post("/enquiries", addEnquiry);
staffRoutes.post("/enquiries/:id/convert", convertEnquiry);

// Learners feature
staffRoutes.get("/learners", listLearners);
staffRoutes.get("/learners/:id", getLearner);
staffRoutes.patch("/learners/:id", editLearner);

// Admissions feature
staffRoutes.get("/admissions", listAdmissions);
staffRoutes.post("/admissions", addAdmission);
staffRoutes.patch("/admissions/:id", editAdmission);

// Timetable feature
staffRoutes.get("/timetable", listTimetable);
staffRoutes.post("/timetable", addLesson);
staffRoutes.patch("/timetable/:id", editLesson);

// Licence Tracking feature
staffRoutes.get("/licence-tracking", listLicenceTracking);
staffRoutes.patch("/licence-tracking/:id", editLicenceTracking);

// Payments feature
staffRoutes.get("/payments", listPayments);
staffRoutes.post("/payments", addPayment);

// Nandana (Owner / Admin Portal) — Routes (/api/v1/admin/*).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import {
  addLesson,
  addVehicle,
  createVehicleLog,
  dashboard,
  editEnquiry,
  editVehicle,
  enquiriesList,
  fineTrace,
  learnerDetail,
  learnersList,
  reassignLesson,
  reassignVehicleBreakdown,
  timetable,
  updateInstructorLeave,
  updateLearnerKyc,
  vehiclesList,
} from "./admin.controller.js";

export const adminRoutes = Router();

adminRoutes.use(authenticate, requireRoles("ADMIN"));
adminRoutes.get("/dashboard", dashboard);
adminRoutes.get("/learners", learnersList);
adminRoutes.get("/learners/:id", learnerDetail);
adminRoutes.patch("/learners/:id/verify-kyc", updateLearnerKyc);
adminRoutes.get("/vehicles", vehiclesList);
adminRoutes.post("/vehicles", addVehicle);
adminRoutes.patch("/vehicles/:id", editVehicle);
adminRoutes.post("/vehicles/:id/logs", createVehicleLog);
adminRoutes.post("/vehicles/:id/reassign-breakdown", reassignVehicleBreakdown);
adminRoutes.post("/fines/trace", fineTrace);
adminRoutes.get("/timetable", timetable);
adminRoutes.post("/lessons", addLesson);
adminRoutes.patch("/lessons/:id/reassign", reassignLesson);
adminRoutes.patch("/instructors/:id/leave", updateInstructorLeave);
adminRoutes.get("/enquiries", enquiriesList);
adminRoutes.patch("/enquiries/:id", editEnquiry);

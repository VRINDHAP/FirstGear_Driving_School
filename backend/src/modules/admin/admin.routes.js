// Nandana (Owner / Admin Portal) — Routes (/api/v1/admin/*).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import {
  addInvoice,
  addLesson,
  addPayment,
  addVehicle,
  createVehicleLog,
  dashboard,
  duesList,
  editEnquiry,
  editLicence,
  editVehicle,
  enquiriesList,
  expiringLicences,
  fineTrace,
  invoicesList,
  learnerDetail,
  learnersList,
  licencesList,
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
adminRoutes.get("/licences", licencesList);
adminRoutes.get("/licences/expiring", expiringLicences);
adminRoutes.patch("/licences/:id", editLicence);
adminRoutes.get("/invoices", invoicesList);
adminRoutes.post("/invoices", addInvoice);
adminRoutes.post("/invoices/:id/payments", addPayment);
adminRoutes.get("/dues", duesList);

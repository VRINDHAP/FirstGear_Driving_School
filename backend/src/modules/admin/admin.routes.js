// Nandana (Owner / Admin Portal) — Routes (/api/v1/admin/*).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import {
  addInvoice,
  addLesson,
  addPayment,
  addVehicle,
  createInvite,
  createTeamMember,
  createVehicleLog,
  dashboard,
  duesList,
  editEnquiry,
  editLicence,
  editVehicle,
  enquiriesList,
  expiringLicences,
  fineTrace,
  generatePayroll,
  invitesList,
  invoicesList,
  learnerDetail,
  learnersList,
  licencesList,
  payPayroll,
  payrollList,
  reassignLesson,
  reassignVehicleBreakdown,
  regenerateInvite,
  reportsPdf,
  reportsSummary,
  revokeInvite,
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
adminRoutes.get("/payroll", payrollList);
adminRoutes.post("/payroll/generate", generatePayroll);
adminRoutes.patch("/payroll/:id/pay", payPayroll);
adminRoutes.get("/reports/summary", reportsSummary);
adminRoutes.get("/reports/pdf", reportsPdf);
adminRoutes.post("/users", createTeamMember);
adminRoutes.get("/invites", invitesList);
adminRoutes.post("/invites", createInvite);
adminRoutes.post("/invites/:userId/regenerate", regenerateInvite);
adminRoutes.delete("/invites/:userId", revokeInvite);

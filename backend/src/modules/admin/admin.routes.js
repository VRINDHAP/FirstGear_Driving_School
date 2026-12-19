// Nandana (Owner / Admin Portal) — Routes (/api/v1/admin/*).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import {
  dashboard,
  learnerDetail,
  learnersList,
  updateLearnerKyc,
} from "./admin.controller.js";

export const adminRoutes = Router();

adminRoutes.use(authenticate, requireRoles("ADMIN"));
adminRoutes.get("/dashboard", dashboard);
adminRoutes.get("/learners", learnersList);
adminRoutes.get("/learners/:id", learnerDetail);
adminRoutes.patch("/learners/:id/verify-kyc", updateLearnerKyc);

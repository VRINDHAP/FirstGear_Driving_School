// Vrindha (Staff / Tutor Desk) — Routes (/api/v1/staff/*).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import { dashboard } from "./staff.controller.js";

export const staffRoutes = Router();

staffRoutes.use(authenticate, requireRoles("STAFF", "ADMIN"));
staffRoutes.get("/dashboard", dashboard);

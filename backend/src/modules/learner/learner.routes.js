// Sooraj (Learner Portal) — Routes (/api/v1/learner/*).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import { dashboard } from "./learner.controller.js";

export const learnerRoutes = Router();

learnerRoutes.use(authenticate, requireRoles("LEARNER"));
learnerRoutes.get("/dashboard", dashboard);

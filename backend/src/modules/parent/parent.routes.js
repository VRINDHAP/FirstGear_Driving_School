// Vrindha (Parent Portal) — Routes (/api/v1/parent/*).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import {
  attendance,
  children,
  dashboard,
  learnerProfile,
  licence,
  payments,
  progress,
  schedule,
} from "./parent.controller.js";

export const parentRoutes = Router();

// Protect every /parent/* route so only logged-in PARENT users can access them.
parentRoutes.use(authenticate, requireRoles("PARENT"));

parentRoutes.get("/children", children);
parentRoutes.get("/dashboard", dashboard);
parentRoutes.get("/learner-profile", learnerProfile);
parentRoutes.get("/schedule", schedule);
parentRoutes.get("/attendance", attendance);
parentRoutes.get("/progress", progress);
parentRoutes.get("/licence", licence);
parentRoutes.get("/payments", payments);

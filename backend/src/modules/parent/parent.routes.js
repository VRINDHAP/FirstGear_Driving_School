// Vrindha (Parent Portal) — Routes (/api/v1/parent/*).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import { children } from "./parent.controller.js";

export const parentRoutes = Router();

parentRoutes.use(authenticate, requireRoles("PARENT"));
parentRoutes.get("/children", children);

import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { acceptInvite, getInvite, login, me, refresh, register } from "./auth.controller.js";

export const authRoutes = Router();

authRoutes.post("/login", login);
authRoutes.post("/register", register);
authRoutes.post("/refresh", refresh);
authRoutes.get("/me", authenticate, me);
authRoutes.get("/invites/:token", getInvite);
authRoutes.post("/invites/:token/accept", acceptInvite);

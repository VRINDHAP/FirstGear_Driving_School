import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { login, me, register } from "./auth.controller.js";

export const authRoutes = Router();

authRoutes.post("/login", login);
authRoutes.post("/register", register);
authRoutes.get("/me", authenticate, me);

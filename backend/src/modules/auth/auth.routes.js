import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { rateLimit } from "../../middleware/rateLimit.js";
import {
  acceptInvite,
  changePassword,
  confirmEmailVerify,
  forgotPassword,
  getInvite,
  getProfile,
  login,
  me,
  refresh,
  register,
  resetPassword,
  sendEmailVerify,
  updateProfile,
} from "./auth.controller.js";

export const authRoutes = Router();

const authLimiter = rateLimit({ name: "auth", maxRequests: 25, windowMs: 15 * 60 * 1000 });
const resetLimiter = rateLimit({ name: "reset", maxRequests: 10, windowMs: 15 * 60 * 1000 });

authRoutes.post("/login", authLimiter, login);
authRoutes.post("/register", authLimiter, register);
authRoutes.post("/refresh", refresh);
authRoutes.get("/me", authenticate, me);
authRoutes.get("/profile", authenticate, getProfile);
authRoutes.patch("/profile", authenticate, updateProfile);
authRoutes.post("/profile/password", authenticate, changePassword);
authRoutes.post("/forgot-password", resetLimiter, forgotPassword);
authRoutes.post("/reset-password", resetLimiter, resetPassword);
authRoutes.post("/verify-email/request", authenticate, resetLimiter, sendEmailVerify);
authRoutes.get("/verify-email/:token", authLimiter, confirmEmailVerify);
authRoutes.get("/invites/:token", authLimiter, getInvite);
authRoutes.post("/invites/:token/accept", authLimiter, acceptInvite);

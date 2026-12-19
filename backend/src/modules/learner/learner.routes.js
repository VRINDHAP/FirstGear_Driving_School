// Sooraj (Learner Portal) — Routes (/api/v1/learner/*).
import { Router } from "express";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import {
  dashboard,
  invoiceDetail,
  lessons,
  licence,
  payments,
  postLicenceReview,
  profile,
  progress,
  quizAttempts,
  quizQuestions,
  submitQuiz,
  updateProfile,
} from "./learner.controller.js";

export const learnerRoutes = Router();

learnerRoutes.use(authenticate, requireRoles("LEARNER"));
learnerRoutes.get("/dashboard", dashboard);
learnerRoutes.get("/profile", profile);
learnerRoutes.patch("/profile", updateProfile);
learnerRoutes.get("/lessons", lessons);
learnerRoutes.get("/progress", progress);
learnerRoutes.get("/payments", payments);
learnerRoutes.get("/invoices/:id", invoiceDetail);
learnerRoutes.get("/licence", licence);
learnerRoutes.post("/licence/review", postLicenceReview);
learnerRoutes.get("/quiz/questions", quizQuestions);
learnerRoutes.post("/quiz/submit", submitQuiz);
learnerRoutes.get("/quiz/attempts", quizAttempts);

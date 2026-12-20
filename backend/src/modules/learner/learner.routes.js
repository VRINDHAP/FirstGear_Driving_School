// Sooraj (Learner Portal) — Routes (/api/v1/learner/*).
import { Router } from "express";
import multer from "multer";
import { authenticate } from "../../middleware/auth.js";
import { requireRoles } from "../../middleware/permissions.js";
import {
  bookLesson,
  cancelEnrollment,
  cancelLesson,
  dashboard,
  enrollCourse,
  invoiceDetail,
  lessons,
  licence,
  payInvoice,
  payments,
  postLicenceReview,
  profile,
  progress,
  quotaLedger,
  quotationPdf,
  quizAttempts,
  quizQuestions,
  rescheduleLesson,
  saveSignature,
  slots,
  submitQuiz,
  updateProfile,
  uploadDocumentFile,
  uploadDocuments,
} from "./learner.controller.js";

const kycUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

export const learnerRoutes = Router();

learnerRoutes.use(authenticate, requireRoles("LEARNER"));
learnerRoutes.get("/dashboard", dashboard);
learnerRoutes.get("/quotation/pdf", quotationPdf);
learnerRoutes.post("/enroll", enrollCourse);
learnerRoutes.post("/enrollments/:id/cancel", cancelEnrollment);
learnerRoutes.post("/payments/pay", payInvoice);
learnerRoutes.get("/quota-ledger", quotaLedger);
learnerRoutes.get("/profile", profile);
learnerRoutes.patch("/profile", updateProfile);
learnerRoutes.post("/profile/documents", uploadDocuments);
learnerRoutes.post("/profile/documents/upload", kycUpload.single("file"), uploadDocumentFile);
learnerRoutes.post("/profile/signature", saveSignature);
learnerRoutes.get("/slots", slots);
learnerRoutes.post("/lessons/book", bookLesson);
learnerRoutes.patch("/lessons/:id/reschedule", rescheduleLesson);
learnerRoutes.post("/lessons/:id/cancel", cancelLesson);
learnerRoutes.get("/lessons", lessons);
learnerRoutes.get("/progress", progress);
learnerRoutes.get("/payments", payments);
learnerRoutes.get("/invoices/:id", invoiceDetail);
learnerRoutes.get("/licence", licence);
learnerRoutes.post("/licence/review", postLicenceReview);
learnerRoutes.get("/quiz/questions", quizQuestions);
learnerRoutes.post("/quiz/submit", submitQuiz);
learnerRoutes.get("/quiz/attempts", quizAttempts);

// Sooraj (Learner Portal) — Express controllers.
import { sendSuccess } from "../../utils/response.js";
import {
  bookLearnerLesson,
  cancelLearnerEnrollment,
  cancelLearnerLesson,
  enrollLearnerInCourse,
  getAvailableSlots,
  getDashboardSummary,
  getLearnerInvoiceById,
  getLearnerLessons,
  getLearnerLicence,
  getLearnerPayments,
  getLearnerProfile,
  getLearnerProgress,
  getLearnerQuotaLedger,
  getLearnerQuotationPdf,
  getQuizAttempts,
  getQuizQuestions,
  payLearnerInvoice,
  rescheduleLearnerLesson,
  saveLearnerDocuments,
  saveLearnerSignature,
  submitLicenceReview,
  submitQuizAttempt,
  updateLearnerProfile,
  uploadLearnerDocumentFile,
} from "./learner.service.js";

export async function dashboard(req, res, next) {
  try {
    const data = await getDashboardSummary(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function quotationPdf(req, res, next) {
  try {
    const courseId = typeof req.query.course_id === "string" && req.query.course_id.trim()
      ? req.query.course_id.trim()
      : null;
    const { buffer, filename } = await getLearnerQuotationPdf(req.user, courseId);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Content-Length", buffer.length);
    return res.status(200).send(buffer);
  } catch (err) {
    return next(err);
  }
}

export async function profile(req, res, next) {
  try {
    const data = await getLearnerProfile(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const data = await updateLearnerProfile(req.user, req.body);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function lessons(req, res, next) {
  try {
    const data = await getLearnerLessons(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function progress(req, res, next) {
  try {
    const data = await getLearnerProgress(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function payments(req, res, next) {
  try {
    const data = await getLearnerPayments(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function invoiceDetail(req, res, next) {
  try {
    const data = await getLearnerInvoiceById(req.user, req.params.id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function licence(req, res, next) {
  try {
    const data = await getLearnerLicence(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function postLicenceReview(req, res, next) {
  try {
    const data = await submitLicenceReview(req.user, req.body);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function quizQuestions(req, res, next) {
  try {
    const data = await getQuizQuestions(req.query.category);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function submitQuiz(req, res, next) {
  try {
    const data = await submitQuizAttempt(req.user, req.body);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function quizAttempts(req, res, next) {
  try {
    const data = await getQuizAttempts(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function uploadDocuments(req, res, next) {
  try {
    const data = await saveLearnerDocuments(req.user, req.body);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function uploadDocumentFile(req, res, next) {
  try {
    const data = await uploadLearnerDocumentFile(req.user, {
      docType: req.body?.doc_type,
      file: req.file,
    });
    return sendSuccess(res, data, "Document uploaded successfully");
  } catch (err) {
    return next(err);
  }
}

export async function saveSignature(req, res, next) {
  try {
    const data = await saveLearnerSignature(req.user, req.body);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function slots(req, res, next) {
  try {
    const data = await getAvailableSlots(req.query);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function bookLesson(req, res, next) {
  try {
    const data = await bookLearnerLesson(req.user, req.body);
    return sendSuccess(res, data, 201);
  } catch (err) {
    return next(err);
  }
}

export async function rescheduleLesson(req, res, next) {
  try {
    const data = await rescheduleLearnerLesson(req.user, req.params.id, req.body);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function cancelLesson(req, res, next) {
  try {
    const data = await cancelLearnerLesson(req.user, req.params.id, req.body);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function enrollCourse(req, res, next) {
  try {
    const data = await enrollLearnerInCourse(req.user, req.body?.course_id);
    return sendSuccess(res, data, "Course selected and invoice created", 201);
  } catch (err) {
    return next(err);
  }
}

export async function payInvoice(req, res, next) {
  try {
    const data = await payLearnerInvoice(req.user, req.body || {});
    return sendSuccess(res, data, "Payment recorded successfully", 201);
  } catch (err) {
    return next(err);
  }
}

export async function cancelEnrollment(req, res, next) {
  try {
    const data = await cancelLearnerEnrollment(req.user, req.params.id, req.body || {});
    return sendSuccess(res, data, data.message);
  } catch (err) {
    return next(err);
  }
}

export async function quotaLedger(req, res, next) {
  try {
    const data = await getLearnerQuotaLedger(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

// Sooraj (Learner Portal) — Express controllers.
import { sendSuccess } from "../../utils/response.js";
import {
  getDashboardSummary,
  getLearnerInvoiceById,
  getLearnerLessons,
  getLearnerLicence,
  getLearnerPayments,
  getLearnerProfile,
  getLearnerProgress,
  getQuizAttempts,
  getQuizQuestions,
  submitLicenceReview,
  submitQuizAttempt,
  updateLearnerProfile,
} from "./learner.service.js";

export async function dashboard(req, res, next) {
  try {
    const data = await getDashboardSummary(req.user);
    return sendSuccess(res, data);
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

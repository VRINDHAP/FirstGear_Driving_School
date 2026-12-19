// Sooraj (Learner Portal) — Express controllers.
import { sendSuccess } from "../../utils/response.js";
import {
  getDashboardSummary,
  getLearnerLessons,
  getLearnerProfile,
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

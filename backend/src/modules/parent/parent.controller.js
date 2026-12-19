// Vrindha (Parent Portal) — Express controllers.
import { sendSuccess } from "../../utils/response.js";
import {
  getLearnerProfiles,
  getParentAttendance,
  getParentDashboard,
  getParentLicences,
  getParentPayments,
  getParentProgress,
  getParentSchedule,
  listLinkedChildren,
} from "./parent.service.js";

function readLearnerIdQuery(req) {
  return typeof req.query.learner_id === "string" ? req.query.learner_id.trim() : "";
}

// GET /api/v1/parent/children
export async function children(req, res, next) {
  try {
    const data = await listLinkedChildren(req.user.id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

// GET /api/v1/parent/dashboard
export async function dashboard(req, res, next) {
  try {
    const data = await getParentDashboard(req.user.id, readLearnerIdQuery(req));
    return sendSuccess(res, data, "Parent dashboard fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// GET /api/v1/parent/learner-profile
export async function learnerProfile(req, res, next) {
  try {
    const data = await getLearnerProfiles(req.user.id, readLearnerIdQuery(req));
    return sendSuccess(res, data, "Learner profile fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// GET /api/v1/parent/schedule
export async function schedule(req, res, next) {
  try {
    const data = await getParentSchedule(req.user.id, readLearnerIdQuery(req));
    return sendSuccess(res, data, "Schedule fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// GET /api/v1/parent/attendance
export async function attendance(req, res, next) {
  try {
    const data = await getParentAttendance(req.user.id, readLearnerIdQuery(req));
    return sendSuccess(res, data, "Attendance fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// GET /api/v1/parent/progress
export async function progress(req, res, next) {
  try {
    const data = await getParentProgress(req.user.id, readLearnerIdQuery(req));
    return sendSuccess(res, data, "Progress fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// GET /api/v1/parent/licence
export async function licence(req, res, next) {
  try {
    const data = await getParentLicences(req.user.id, readLearnerIdQuery(req));
    return sendSuccess(res, data, "Licence status fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// GET /api/v1/parent/payments
export async function payments(req, res, next) {
  try {
    const data = await getParentPayments(req.user.id, readLearnerIdQuery(req));
    return sendSuccess(res, data, "Payments fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// Surya (Instructor Portal) — Express controllers.
import { z } from "zod";
import { AppError, sendSuccess } from "../../utils/response.js";
import {
  getDashboardSummary,
  getInstructorPayroll,
  getLearnerHistory,
  getTimetable,
  listInstructorVehicles,
  reportVehicleBreakdown,
  searchLearners,
  startLesson as startLessonService,
  submitLessonProgress,
  updateAvailability,
} from "./instructor.service.js";

const availabilitySchema = z.object({
  is_on_leave: z.boolean(),
  leave_note: z.string().max(300).nullable().optional(),
});

const scoreField = z.number().int().min(1).max(5);

const progressSchema = z.object({
  steering_score: scoreField,
  clutch_control_score: scoreField,
  gear_shifting_score: scoreField,
  reverse_parking_score: scoreField,
  hill_start_score: scoreField,
  traffic_rules_score: scoreField,
  overall_rating: scoreField,
  skills_practised: z.array(z.string().min(1)).optional(),
  instructor_notes: z.string().max(1000).nullable().optional(),
  next_lesson_focus: z.string().max(300).nullable().optional(),
});

const breakdownSchema = z.object({
  location: z.string().min(2).max(200),
  description: z.string().min(4).max(500),
});

export async function dashboard(req, res, next) {
  try {
    const data = await getDashboardSummary(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function toggleAvailability(req, res, next) {
  try {
    const parsed = availabilitySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "Invalid availability payload", "VALIDATION_ERROR");
    }
    const data = await updateAvailability(req.user, parsed.data);
    const message = data.is_on_leave
      ? "Marked as on leave"
      : "Availability updated to on duty";
    return sendSuccess(res, data, message);
  } catch (err) {
    return next(err);
  }
}

export async function timetable(req, res, next) {
  try {
    const items = await getTimetable(req.user, req.query.start, req.query.end);
    return sendSuccess(res, items);
  } catch (err) {
    return next(err);
  }
}

export async function startLesson(req, res, next) {
  try {
    const data = await startLessonService(req.user, req.params.lessonId);
    return sendSuccess(res, data, "Lesson started");
  } catch (err) {
    return next(err);
  }
}

export async function logProgress(req, res, next) {
  try {
    const parsed = progressSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "All skill scores (1–5) are required.", "VALIDATION_ERROR");
    }
    const data = await submitLessonProgress(req.user, req.params.lessonId, parsed.data);
    return sendSuccess(res, data, "Lesson progress saved and marked completed", 201);
  } catch (err) {
    return next(err);
  }
}

export async function learners(req, res, next) {
  try {
    const data = await searchLearners(typeof req.query.q === "string" ? req.query.q : "");
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function learnerHistory(req, res, next) {
  try {
    const data = await getLearnerHistory(req.params.learnerId);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function vehicles(_req, res, next) {
  try {
    const data = await listInstructorVehicles();
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function reportBreakdown(req, res, next) {
  try {
    const parsed = breakdownSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "Location and breakdown description are required.", "VALIDATION_ERROR");
    }
    const data = await reportVehicleBreakdown(req.user, req.params.vehicleId, parsed.data);
    return sendSuccess(res, data, "Breakdown reported and Admin alerted", 201);
  } catch (err) {
    return next(err);
  }
}

export async function payroll(req, res, next) {
  try {
    const data = await getInstructorPayroll(req.user);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

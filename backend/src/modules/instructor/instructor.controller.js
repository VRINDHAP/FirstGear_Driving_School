// Surya (Instructor Portal) — Express controllers.
//
// Controllers only do three things: validate the request, call the service, wrap the
// result in the standard { success, message, data } envelope. All business rules live in
// instructor.service.js so they are easy to find and test.
import { z } from "zod";
import { AppError, sendSuccess } from "../../utils/response.js";
import {
  getDashboardSummary,
  getInstructorPayroll,
  getLearnerHistory,
  getPendingNotesLessons,
  getTimetable,
  listInstructorVehicles,
  reportVehicleBreakdown,
  searchLearners,
  startLesson as startLessonService,
  submitLessonProgress,
  updateAvailability,
} from "./instructor.service.js";

// --- Validation schemas ----------------------------------------------------

const uuidSchema = z.string().uuid();

/** Throws a clean 400 (instead of a Postgres "invalid uuid" 500) for malformed ids. */
function parseUuid(value, label) {
  const parsed = uuidSchema.safeParse(value);
  if (!parsed.success) throw new AppError(400, `Invalid ${label}.`, "VALIDATION_ERROR");
  return parsed.data;
}

const availabilitySchema = z.object({
  is_on_leave: z.boolean(),
  leave_note: z.string().max(300).nullable().optional(),
});

// A skill score is 1–5, or null/omitted when that skill was not practised in the lesson.
const skillScore = z.number().int().min(1).max(5).nullable().optional();

const progressSchema = z.object({
  steering_score: skillScore,
  clutch_control_score: skillScore,
  gear_shifting_score: skillScore,
  reverse_parking_score: skillScore,
  hill_start_score: skillScore,
  traffic_rules_score: skillScore,
  instructor_notes: z.string().max(1000).nullable().optional(),
  next_lesson_focus: z.string().max(300).nullable().optional(),
});

const breakdownSchema = z.object({
  location: z.string().trim().min(2).max(200),
  description: z.string().trim().min(4).max(500),
});

// --- Handlers ---------------------------------------------------------------

export async function dashboard(req, res, next) {
  try {
    return sendSuccess(res, await getDashboardSummary(req.user));
  } catch (err) {
    return next(err);
  }
}

export async function toggleAvailability(req, res, next) {
  try {
    const parsed = availabilitySchema.safeParse(req.body);
    if (!parsed.success) throw new AppError(400, "Invalid availability payload.", "VALIDATION_ERROR");

    const data = await updateAvailability(req.user, parsed.data);
    return sendSuccess(res, data, data.is_on_leave ? "Marked as on leave" : "Back on duty");
  } catch (err) {
    return next(err);
  }
}

export async function timetable(req, res, next) {
  try {
    return sendSuccess(res, await getTimetable(req.user, req.query.start, req.query.end));
  } catch (err) {
    return next(err);
  }
}

export async function startLesson(req, res, next) {
  try {
    const lessonId = parseUuid(req.params.lessonId, "lesson id");
    return sendSuccess(res, await startLessonService(req.user, lessonId), "Lesson started");
  } catch (err) {
    return next(err);
  }
}

export async function pendingNotes(req, res, next) {
  try {
    return sendSuccess(res, await getPendingNotesLessons(req.user));
  } catch (err) {
    return next(err);
  }
}

export async function logProgress(req, res, next) {
  try {
    const lessonId = parseUuid(req.params.lessonId, "lesson id");
    const parsed = progressSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "Skill scores must be whole numbers from 1 to 5.", "VALIDATION_ERROR");
    }
    const data = await submitLessonProgress(req.user, lessonId, parsed.data);
    return sendSuccess(res, data, "Lesson completed and notes saved", 201);
  } catch (err) {
    return next(err);
  }
}

export async function learners(req, res, next) {
  try {
    const q = typeof req.query.q === "string" ? req.query.q : "";
    return sendSuccess(res, await searchLearners(q));
  } catch (err) {
    return next(err);
  }
}

export async function learnerHistory(req, res, next) {
  try {
    const learnerId = parseUuid(req.params.learnerId, "learner id");
    return sendSuccess(res, await getLearnerHistory(learnerId));
  } catch (err) {
    return next(err);
  }
}

export async function vehicles(req, res, next) {
  try {
    return sendSuccess(res, await listInstructorVehicles(req.user));
  } catch (err) {
    return next(err);
  }
}

export async function reportBreakdown(req, res, next) {
  try {
    const vehicleId = parseUuid(req.params.vehicleId, "vehicle id");
    const parsed = breakdownSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "Location and a short issue description are required.", "VALIDATION_ERROR");
    }
    const data = await reportVehicleBreakdown(req.user, vehicleId, parsed.data);
    return sendSuccess(res, data, "Breakdown reported — Admin has been alerted", 201);
  } catch (err) {
    return next(err);
  }
}

export async function payroll(req, res, next) {
  try {
    return sendSuccess(res, await getInstructorPayroll(req.user));
  } catch (err) {
    return next(err);
  }
}

// Surya (Instructor Portal) — Express controllers.
import { z } from "zod";
import { AppError, sendSuccess } from "../../utils/response.js";
import {
  getDashboardSummary,
  getTimetable,
  startLesson as startLessonService,
  updateAvailability,
} from "./instructor.service.js";

const availabilitySchema = z.object({
  is_on_leave: z.boolean(),
  leave_note: z.string().max(300).nullable().optional(),
});

export async function dashboard(_req, res, next) {
  try {
    const data = await getDashboardSummary(_req.user);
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

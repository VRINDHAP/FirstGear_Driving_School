// Shared Smart Slot Scheduling & Auto-Assignment routes (/api/v1/scheduling/*)
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../../config/supabase.js";
import { authenticate } from "../../middleware/auth.js";
import { computeDailySlots } from "../../utils/slotScheduler.js";
import { getIstDayRange } from "../../utils/time.js";
import { AppError, sendSuccess } from "../../utils/response.js";
import { wsManager } from "../../utils/websocket.js";

export const schedulingRoutes = Router();

schedulingRoutes.use(authenticate);

const slotsQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  vehicle_kind: z.enum(["CAR", "SCOOTER"]).default("CAR"),
  duration_mins: z.coerce.number().int().min(15).max(120).optional(),
  female_only: z.enum(["true", "false"]).optional(),
});

const assignBodySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start_time: z.string().datetime(),
  vehicle_kind: z.enum(["CAR", "SCOOTER"]).default("CAR"),
  duration_mins: z.coerce.number().int().min(15).max(120).default(45),
  female_only: z.boolean().default(false),
  pickup_required: z.boolean().default(false),
  pickup_address: z.string().max(300).optional().nullable(),
  book: z.boolean().default(true),
});

async function loadSchedulerContext(dateStr, user) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const istOffsetMs = 5.5 * 60 * 60 * 1000;
  const approxUtc = new Date(Date.UTC(y, m - 1, d, 12, 0) - istOffsetMs);
  const day = getIstDayRange(approxUtc);

  const [instRes, vehRes, lessonsRes, learnerRes] = await Promise.all([
    supabase
      .from("instructors")
      .select("id, shift, can_teach_car, can_teach_scooter, is_on_leave, user:users!instructors_user_id_fkey ( full_name, gender )"),
    supabase
      .from("vehicles")
      .select("id, code, model_name, registration_no, vehicle_kind, status"),
    supabase
      .from("lessons")
      .select("id, instructor_id, vehicle_id, learner_id, status, start_time, end_time")
      .in("status", ["SCHEDULED", "IN_PROGRESS"])
      .gte("start_time", day.start.toISOString())
      .lt("start_time", day.end.toISOString()),
    user.role === "LEARNER"
      ? supabase
          .from("learners")
          .select("id, primary_vehicle_id, pickup_address, prefers_female_instructor")
          .eq("user_id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (instRes.error) throw new AppError(500, instRes.error.message, "DB_ERROR");
  if (vehRes.error) throw new AppError(500, vehRes.error.message, "DB_ERROR");
  if (lessonsRes.error) throw new AppError(500, lessonsRes.error.message, "DB_ERROR");

  let preferredInstructorId = null;
  if (learnerRes.data) {
    const { data: lastLesson } = await supabase
      .from("lessons")
      .select("instructor_id")
      .eq("learner_id", learnerRes.data.id)
      .eq("status", "COMPLETED")
      .order("start_time", { ascending: false })
      .limit(1)
      .maybeSingle();
    preferredInstructorId = lastLesson?.instructor_id || null;
  }

  return {
    instructors: instRes.data || [],
    vehicles: vehRes.data || [],
    existingLessons: lessonsRes.data || [],
    learner: learnerRes.data,
    preferredInstructorId,
  };
}

/** GET /api/v1/scheduling/slots — Calendar view of scored, conflict-free slots. */
schedulingRoutes.get("/slots", async (req, res, next) => {
  try {
    const parsed = slotsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid query", "VALIDATION_ERROR");
    }

    const { date, vehicle_kind, female_only } = parsed.data;
    const duration_mins = parsed.data.duration_mins || (vehicle_kind === "SCOOTER" ? 30 : 45);
    const ctx = await loadSchedulerContext(date, req.user);

    const femaleOnlyBool =
      female_only !== undefined
        ? female_only === "true"
        : Boolean(ctx.learner?.prefers_female_instructor);

    const slots = computeDailySlots({
      dateStr: date,
      vehicleKind: vehicle_kind,
      durationMins: duration_mins,
      femaleOnly: femaleOnlyBool,
      instructors: ctx.instructors,
      vehicles: ctx.vehicles,
      existingLessons: ctx.existingLessons,
      primaryVehicleId: ctx.learner?.primary_vehicle_id || null,
      preferredInstructorId: ctx.preferredInstructorId,
    });

    return sendSuccess(res, {
      date,
      vehicle_kind,
      duration_mins,
      female_only: femaleOnlyBool,
      slots,
    });
  } catch (err) {
    return next(err);
  }
});

/** POST /api/v1/scheduling/assign — Run the algorithm to assign & optionally book the best slot. */
schedulingRoutes.post("/assign", async (req, res, next) => {
  try {
    const parsed = assignBodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid booking payload", "VALIDATION_ERROR");
    }

    const payload = parsed.data;
    const ctx = await loadSchedulerContext(payload.date, req.user);
    const slots = computeDailySlots({
      dateStr: payload.date,
      vehicleKind: payload.vehicle_kind,
      durationMins: payload.duration_mins,
      femaleOnly: payload.female_only,
      instructors: ctx.instructors,
      vehicles: ctx.vehicles,
      existingLessons: ctx.existingLessons,
      primaryVehicleId: ctx.learner?.primary_vehicle_id || null,
      preferredInstructorId: ctx.preferredInstructorId,
    });

    const targetMs = new Date(payload.start_time).getTime();
    const match = slots.find((s) => new Date(s.start_time).getTime() === targetMs);

    if (!match || !match.available || !match.recommended) {
      throw new AppError(
        409,
        "No instructor and vehicle pair is available for that slot. Please pick another time.",
        "SLOT_UNAVAILABLE"
      );
    }

    if (!payload.book || req.user.role !== "LEARNER") {
      return sendSuccess(res, { slot: match }, "Optimal assignment computed");
    }

    if (!ctx.learner) {
      throw new AppError(404, "Learner profile not found.", "NOT_FOUND");
    }

    const { data: enrollment } = await supabase
      .from("enrollments")
      .select("id, lessons_remaining")
      .eq("learner_id", ctx.learner.id)
      .eq("status", "ACTIVE")
      .maybeSingle();

    const isExtra = !enrollment || (enrollment.lessons_remaining || 0) <= 0;

    const { data: inserted, error: insertErr } = await supabase
      .from("lessons")
      .insert({
        enrollment_id: enrollment?.id || null,
        learner_id: ctx.learner.id,
        instructor_id: match.recommended.instructor.id,
        vehicle_id: match.recommended.vehicle.id,
        lesson_kind: isExtra ? "EXTRA" : "REGULAR",
        status: "SCHEDULED",
        start_time: match.start_time,
        end_time: match.end_time,
        duration_mins: payload.duration_mins,
        pickup_required: payload.pickup_required,
        pickup_address: payload.pickup_required
          ? payload.pickup_address || ctx.learner.pickup_address || null
          : null,
        is_extra_lesson: isExtra,
        extra_fee_charged: isExtra ? 450 : 0,
      })
      .select("id, start_time, end_time, status, is_extra_lesson")
      .single();

    if (insertErr) {
      throw new AppError(409, insertErr.message, "SLOT_CONFLICT");
    }

    wsManager.broadcastEvent(
      "lesson.booked",
      {
        lesson_id: inserted.id,
        learner_id: ctx.learner.id,
        instructor_id: match.recommended.instructor.id,
        vehicle_code: match.recommended.vehicle.code,
        start_time: inserted.start_time,
      },
      { targetRoles: ["ADMIN", "STAFF", "INSTRUCTOR", "PARENT"] }
    );

    return sendSuccess(
      res,
      {
        lesson: inserted,
        assignment: match.recommended,
        label: match.label,
      },
      "Lesson booked with optimal instructor & vehicle",
      201
    );
  } catch (err) {
    return next(err);
  }
});

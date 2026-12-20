// Lesson Scheduling & Direct Instructor Booking routes (/api/v1/scheduling/*)
import { Router } from "express";
import { z } from "zod";
import { env } from "../../config/env.js";
import { supabase } from "../../config/supabase.js";
import { authenticate } from "../../middleware/auth.js";
import {
  SHIFT_WINDOWS,
  computeDailySlots,
  isActiveTeachingInstructor,
  overlaps,
} from "../../utils/slotScheduler.js";
import {
  CONSUMING_LESSON_STATUSES,
  checkAgeEligibility,
  computeLessonPaymentAccess,
  computeOverdueStatus,
  resolveInvoiceTotalsForEnrollment,
} from "../../utils/paymentAccess.js";
import { getIstDayRange } from "../../utils/time.js";
import { AppError, sendSuccess } from "../../utils/response.js";
import { wsManager } from "../../utils/websocket.js";

export const schedulingRoutes = Router();

schedulingRoutes.use(authenticate);

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MIN_MS = 60 * 1000;
const MAX_ADVANCE_DAYS = 30;

const slotsQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  vehicle_kind: z.enum(["CAR", "SCOOTER"]).default("CAR"),
  duration_mins: z.coerce.number().int().min(15).max(120).optional(),
  female_only: z.enum(["true", "false"]).optional(),
  instructor_id: z.string().uuid().optional().or(z.literal("")),
});

const bookBodySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format"),
  start_time: z.string().datetime(),
  vehicle_kind: z.enum(["CAR", "SCOOTER"]).default("CAR"),
  duration_mins: z.coerce.number().int().min(15).max(120).default(45),
  female_only: z.boolean().default(false),
  instructor_id: z.string().uuid("Please select a valid instructor.").optional().nullable(),
  vehicle_id: z.string().uuid("Please select a valid vehicle.").optional().nullable(),
  pickup_required: z.boolean().default(false),
  pickup_address: z.string().max(300).optional().nullable(),
  book: z.boolean().default(true),
});

function validateBookingDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const nowIst = new Date(Date.now() + IST_OFFSET_MS);
  const todayStr = nowIst.toISOString().slice(0, 10);

  const targetDate = new Date(Date.UTC(y, m - 1, d));
  if (
    targetDate.getUTCFullYear() !== y ||
    targetDate.getUTCMonth() !== m - 1 ||
    targetDate.getUTCDate() !== d
  ) {
    throw new AppError(400, "Invalid calendar date.", "INVALID_DATE");
  }

  if (dateStr < todayStr) {
    throw new AppError(400, "Cannot view or book lessons in the past.", "DATE_IN_PAST");
  }

  const maxIst = new Date(nowIst.getTime() + MAX_ADVANCE_DAYS * 86_400_000)
    .toISOString()
    .slice(0, 10);
  if (dateStr > maxIst) {
    throw new AppError(
      400,
      `Lessons can be booked up to ${MAX_ADVANCE_DAYS} days in advance.`,
      "DATE_TOO_FAR"
    );
  }
}

async function loadSchedulerContext(dateStr, user) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const approxUtc = new Date(Date.UTC(y, m - 1, d, 12, 0) - IST_OFFSET_MS);
  const day = getIstDayRange(approxUtc);

  const [instRes, vehRes, lessonsRes, learnerRes] = await Promise.all([
    supabase
      .from("instructors")
      .select(
        "id, staff_kind, shift, can_teach_car, can_teach_scooter, is_on_leave, user:users!instructors_user_id_fkey ( full_name, gender, is_active )"
      )
      .eq("staff_kind", "INSTRUCTOR"),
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
          .select("id, date_of_birth, primary_vehicle_id, pickup_address, prefers_female_instructor")
          .eq("user_id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (instRes.error) throw new AppError(500, instRes.error.message, "DB_ERROR");
  if (vehRes.error) throw new AppError(500, vehRes.error.message, "DB_ERROR");
  if (lessonsRes.error) throw new AppError(500, lessonsRes.error.message, "DB_ERROR");

  let enrollments = [];
  let paymentSummary = null;
  let invoices = [];
  let usedByEnrollment = new Map();
  if (learnerRes.data) {
    const [enrollRes, invRes, usedRes] = await Promise.all([
      supabase
        .from("enrollments")
        .select(`
          id, lessons_remaining, lessons_completed, total_lessons, status,
          course:courses ( id, code, name, vehicle_kind, lesson_duration_mins )
        `)
        .eq("learner_id", learnerRes.data.id)
        .eq("status", "ACTIVE")
        .order("created_at", { ascending: true }),
      supabase
        .from("invoices")
        .select("id, invoice_number, enrollment_id, due_date, total_amount, amount_paid, balance_due, status")
        .eq("learner_id", learnerRes.data.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("lessons")
        .select("enrollment_id, status")
        .eq("learner_id", learnerRes.data.id)
        .in("status", CONSUMING_LESSON_STATUSES),
    ]);
    enrollments = enrollRes.data || [];
    invoices = invRes.data || [];

    for (const row of usedRes.data || []) {
      if (!row.enrollment_id) continue;
      usedByEnrollment.set(row.enrollment_id, (usedByEnrollment.get(row.enrollment_id) || 0) + 1);
    }

    // Attach exact payment-gated lesson access to each active enrollment.
    enrollments = enrollments.map((enr) => {
      const invTotals = resolveInvoiceTotalsForEnrollment(enr.id, invoices);
      const usedCount = Math.max(
        usedByEnrollment.get(enr.id) || 0,
        Number(enr.lessons_completed || 0)
      );
      const access = computeLessonPaymentAccess({
        totalLessons: enr.total_lessons,
        usedLessons: usedCount,
        totalAmount: invTotals.total_amount,
        amountPaid: invTotals.amount_paid,
        balanceDue: invTotals.balance_due,
      });
      return {
        ...enr,
        invoice_summary: invTotals,
        payment_access: access,
      };
    });

    const invs = invoices;
    const totalAmount = invs.reduce((s, r) => s + Number(r.total_amount || 0), 0);
    const amountPaid = invs.reduce((s, r) => s + Number(r.amount_paid || 0), 0);
    const balanceDue = Math.max(0, invs.reduce((s, r) => s + Number(r.balance_due || 0), 0));

    let paymentStatus = enrollments.length > 0 ? "UNPAID" : "NO_COURSE";
    let lessonAccessStatus = enrollments.length > 0 ? "PAYMENT_REQUIRED" : "NO_COURSE";
    if (invs.length > 0) {
      if (balanceDue <= 0.01) {
        paymentStatus = "PAID";
        lessonAccessStatus = "FULL_ACCESS";
      } else if (amountPaid > 0) {
        paymentStatus = "PARTIAL";
        lessonAccessStatus = "ACTIVE_PARTIAL";
      }
    }
    const overdue = computeOverdueStatus(invs[0]?.due_date || null, balanceDue);
    paymentSummary = {
      has_invoice: invs.length > 0,
      latest_invoice_id: invs[0]?.id || null,
      latest_invoice_number: invs[0]?.invoice_number || null,
      due_date: invs[0]?.due_date || null,
      is_overdue: overdue.is_overdue,
      days_overdue: overdue.days_overdue,
      total_amount: Number(totalAmount.toFixed(2)),
      amount_paid: Number(amountPaid.toFixed(2)),
      balance_due: Number(balanceDue.toFixed(2)),
      payment_status: paymentStatus,
      lesson_access_status: lessonAccessStatus,
    };
  }

  return {
    instructors: (instRes.data || []).filter(isActiveTeachingInstructor),
    vehicles: vehRes.data || [],
    existingLessons: lessonsRes.data || [],
    learner: learnerRes.data,
    enrollments,
    enrollment: enrollments[0] || null,
    invoices,
    paymentSummary,
  };
}

function buildAllowedPresets(enrollments) {
  if (!enrollments || enrollments.length === 0) return [];
  const seen = new Set();
  const presets = [];
  for (const enr of enrollments) {
    const c = enr.course;
    if (!c) continue;
    const duration = Number(c.lesson_duration_mins || (c.vehicle_kind === "SCOOTER" ? 30 : 45));
    const key = `${c.code}-${c.vehicle_kind}-${duration}`;
    if (seen.has(key)) continue;
    seen.add(key);
    presets.push({
      id: key.toLowerCase(),
      label: `${c.vehicle_kind === "SCOOTER" ? "Two-Wheeler" : c.code === "REFRESHER" ? "Refresher" : "Car"} · ${duration} min`,
      course_name: c.name,
      course_code: c.code,
      kind: c.vehicle_kind,
      duration,
      enrollment_id: enr.id,
      lessons_remaining: Number(enr.lessons_remaining || 0),
    });
  }
  return presets;
}

/**
 * GET /api/v1/scheduling/slots
 * Returns available slots with explicit free instructors, free vehicles,
 * learner double-booking flags, and the instructor directory for selection.
 */
schedulingRoutes.get("/slots", async (req, res, next) => {
  try {
    const parsed = slotsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message || "Invalid query parameters.",
        "VALIDATION_ERROR"
      );
    }

    const { date, female_only, instructor_id } = parsed.data;
    validateBookingDate(date);

    const ctx = await loadSchedulerContext(date, req.user);
    const allowedPresets = buildAllowedPresets(ctx.enrollments);
    const allowedVehicleKinds = Array.from(new Set(allowedPresets.map((p) => p.kind)));

    // If learner has active enrollment(s), scope vehicle kind & duration strictly to their enrolled course(s).
    let effectiveVehicleKind = parsed.data.vehicle_kind;
    let effectiveDuration = parsed.data.duration_mins;
    if (allowedPresets.length > 0 && !allowedVehicleKinds.includes(effectiveVehicleKind)) {
      effectiveVehicleKind = allowedPresets[0].kind;
      effectiveDuration = allowedPresets[0].duration;
    } else if (!effectiveDuration) {
      const matchingPreset = allowedPresets.find((p) => p.kind === effectiveVehicleKind);
      effectiveDuration = matchingPreset?.duration || (effectiveVehicleKind === "SCOOTER" ? 30 : 45);
    }

    const duration_mins = effectiveDuration;
    const vehicle_kind = effectiveVehicleKind;

    const matchingEnrollment =
      ctx.enrollments.find((e) => e.course?.vehicle_kind === vehicle_kind) || ctx.enrollment;

    const femaleOnlyBool =
      female_only !== undefined
        ? female_only === "true"
        : Boolean(ctx.learner?.prefers_female_instructor);

    // Compute full directory counts before filtering to a single instructor.
    const baseResult = computeDailySlots({
      dateStr: date,
      vehicleKind: vehicle_kind,
      durationMins: duration_mins,
      femaleOnly: femaleOnlyBool,
      instructorId: null,
      learnerId: ctx.learner?.id || null,
      instructors: ctx.instructors,
      vehicles: ctx.vehicles,
      existingLessons: ctx.existingLessons,
      primaryVehicleId: ctx.learner?.primary_vehicle_id || null,
    });

    const selectedInstructorId = instructor_id || null;
    const result = selectedInstructorId
      ? computeDailySlots({
          dateStr: date,
          vehicleKind: vehicle_kind,
          durationMins: duration_mins,
          femaleOnly: femaleOnlyBool,
          instructorId: selectedInstructorId,
          learnerId: ctx.learner?.id || null,
          instructors: ctx.instructors,
          vehicles: ctx.vehicles,
          existingLessons: ctx.existingLessons,
          primaryVehicleId: ctx.learner?.primary_vehicle_id || null,
        })
      : baseResult;

    return sendSuccess(res, {
      date,
      vehicle_kind,
      duration_mins,
      female_only: femaleOnlyBool,
      selected_instructor_id: selectedInstructorId,
      instructors: baseResult.instructors,
      slots: result.slots,
      learner_context: ctx.learner
        ? {
            pickup_address: ctx.learner.pickup_address || "",
            prefers_female_instructor: Boolean(ctx.learner.prefers_female_instructor),
            lessons_remaining: matchingEnrollment?.lessons_remaining ?? 0,
            has_active_enrollment: Boolean(matchingEnrollment),
            extra_lesson_fee_inr: env.extraLessonFeeInr,
            allowed_vehicle_kinds: allowedVehicleKinds,
            allowed_presets: allowedPresets,
            active_payment_access: matchingEnrollment?.payment_access || computeLessonPaymentAccess({
              totalLessons: 0,
              usedLessons: 0,
              totalAmount: ctx.paymentSummary?.total_amount || 0,
              amountPaid: ctx.paymentSummary?.amount_paid || 0,
              balanceDue: ctx.paymentSummary?.balance_due || 0,
            }),
            active_invoice_summary: matchingEnrollment?.invoice_summary || {
              invoice_id: ctx.paymentSummary?.latest_invoice_id || null,
              invoice_number: ctx.paymentSummary?.latest_invoice_number || null,
              total_amount: ctx.paymentSummary?.total_amount || 0,
              amount_paid: ctx.paymentSummary?.amount_paid || 0,
              balance_due: ctx.paymentSummary?.balance_due || 0,
              has_invoice: Boolean(ctx.paymentSummary?.has_invoice),
            },
            enrolled_courses: ctx.enrollments.map((e) => ({
              enrollment_id: e.id,
              course_id: e.course?.id || null,
              course_code: e.course?.code || null,
              course_name: e.course?.name || "Course",
              vehicle_kind: e.course?.vehicle_kind || "CAR",
              duration_mins: Number(e.course?.lesson_duration_mins || 45),
              lessons_remaining: Number(e.lessons_remaining || 0),
              lessons_completed: Number(e.lessons_completed || 0),
              total_lessons: Number(e.total_lessons || 0),
              payment_access: e.payment_access,
              invoice_summary: e.invoice_summary,
            })),
            payment_summary: ctx.paymentSummary,
          }
        : null,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/v1/scheduling/assign
 * Books a lesson with the learner's chosen instructor and vehicle, enforcing every
 * edge case atomically on the backend (even if the client state was stale).
 */
schedulingRoutes.post("/assign", async (req, res, next) => {
  try {
    const parsed = bookBodySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message || "Invalid booking payload.",
        "VALIDATION_ERROR"
      );
    }

    const payload = parsed.data;
    validateBookingDate(payload.date);

    if (req.user.role !== "LEARNER") {
      throw new AppError(403, "Only learners can book lessons here.", "FORBIDDEN");
    }

    const ctx = await loadSchedulerContext(payload.date, req.user);
    if (!ctx.learner) {
      throw new AppError(404, "Learner profile not found.", "NOT_FOUND");
    }

    // 0. Enforce course scope when learner has active enrollment(s)
    const allowedPresets = buildAllowedPresets(ctx.enrollments);
    const allowedVehicleKinds = Array.from(new Set(allowedPresets.map((p) => p.kind)));
    if (allowedVehicleKinds.length > 0 && !allowedVehicleKinds.includes(payload.vehicle_kind)) {
      throw new AppError(
        403,
        `Your enrolled course only covers ${allowedVehicleKinds.map((k) => (k === "SCOOTER" ? "two-wheeler" : "car")).join(" and ")} lessons.`,
        "COURSE_MISMATCH"
      );
    }

    const matchingEnrollment =
      ctx.enrollments.find((e) => e.course?.vehicle_kind === payload.vehicle_kind) || ctx.enrollment;

    // 0b. MANDATORY PAYMENT GATE & AGE COMPLIANCE (#14)
    if (!matchingEnrollment) {
      throw new AppError(
        402,
        "Please select a course and make at least a partial payment before booking lessons.",
        "PAYMENT_REQUIRED"
      );
    }
    const ageCheck = checkAgeEligibility(ctx.learner.date_of_birth, payload.vehicle_kind);
    if (!ageCheck.eligible) {
      throw new AppError(403, ageCheck.reason, "AGE_INELIGIBLE");
    }
    const access = matchingEnrollment.payment_access;
    if (!access || !access.can_book) {
      throw new AppError(
        402,
        access?.block_message ||
          "Payment is required before booking lessons. Pay partially (50% min) or in full to unlock your lessons.",
        access?.block_reason || "PAYMENT_REQUIRED"
      );
    }

    // 1. Validate pickup address if home pickup requested
    const resolvedPickupAddress = payload.pickup_required
      ? String(payload.pickup_address || ctx.learner.pickup_address || "").trim()
      : null;
    if (payload.pickup_required && !resolvedPickupAddress) {
      throw new AppError(
        400,
        "Please enter your pickup address or uncheck home pick-up.",
        "PICKUP_ADDRESS_REQUIRED"
      );
    }

    // 2. Validate time slot is in the future
    const startDate = new Date(payload.start_time);
    const endDate = new Date(startDate.getTime() + payload.duration_mins * MIN_MS);
    const startMs = startDate.getTime();
    const endMs = endDate.getTime();
    if (Number.isNaN(startMs)) {
      throw new AppError(400, "Invalid lesson start time.", "INVALID_TIME");
    }
    if (startMs <= Date.now()) {
      throw new AppError(
        400,
        "This time slot has already started or passed. Please choose an upcoming slot.",
        "SLOT_IN_PAST"
      );
    }

    // 3. Check IST operating hours and shift minutes
    const startIst = new Date(startMs + IST_OFFSET_MS);
    const endIst = new Date(endMs + IST_OFFSET_MS);
    const startMin = startIst.getUTCHours() * 60 + startIst.getUTCMinutes();
    const endMin = endIst.getUTCHours() * 60 + endIst.getUTCMinutes();
    if (startMin < 6 * 60 || endMin > 20 * 60) {
      throw new AppError(
        400,
        "Lessons must be scheduled between 6:00 AM and 8:00 PM IST.",
        "OUTSIDE_OPERATING_HOURS"
      );
    }

    // 4. Prevent learner double-booking across active lessons
    const hasLearnerConflict = ctx.existingLessons.some(
      (l) =>
        l.learner_id === ctx.learner.id &&
        (l.status === "SCHEDULED" || l.status === "IN_PROGRESS") &&
        overlaps(startMs, endMs, new Date(l.start_time).getTime(), new Date(l.end_time).getTime())
    );
    if (hasLearnerConflict) {
      throw new AppError(
        409,
        "You already have another lesson booked during this time slot.",
        "LEARNER_TIME_CONFLICT"
      );
    }

    // 5. Validate explicitly selected instructor (or pick first free matching instructor if omitted)
    let chosenInstructor = null;
    if (payload.instructor_id) {
      const inst = ctx.instructors.find((i) => i.id === payload.instructor_id);
      if (!inst) {
        throw new AppError(404, "Selected instructor was not found or is inactive.", "INSTRUCTOR_NOT_FOUND");
      }
      if (inst.is_on_leave) {
        throw new AppError(409, `${inst.user?.full_name || "This instructor"} is currently on leave.`, "INSTRUCTOR_ON_LEAVE");
      }
      if (payload.female_only && inst.user?.gender !== "FEMALE") {
        throw new AppError(
          400,
          "Selected instructor does not match your woman instructor filter.",
          "INSTRUCTOR_GENDER_MISMATCH"
        );
      }
      if (payload.vehicle_kind === "CAR" && !inst.can_teach_car) {
        throw new AppError(400, `${inst.user?.full_name || "This instructor"} teaches scooters only.`, "INSTRUCTOR_VEHICLE_MISMATCH");
      }
      if (payload.vehicle_kind === "SCOOTER" && !inst.can_teach_scooter) {
        throw new AppError(400, `${inst.user?.full_name || "This instructor"} teaches cars only.`, "INSTRUCTOR_VEHICLE_MISMATCH");
      }
      const [shiftStart, shiftEnd] = SHIFT_WINDOWS[inst.shift] || SHIFT_WINDOWS.FULL_DAY;
      if (startMin < shiftStart || endMin > shiftEnd) {
        throw new AppError(
          409,
          `${inst.user?.full_name || "This instructor"} is not available for this slot. Please pick an open slot.`,
          "INSTRUCTOR_OFF_SHIFT"
        );
      }
      const busy = ctx.existingLessons.some(
        (l) =>
          l.instructor_id === inst.id &&
          (l.status === "SCHEDULED" || l.status === "IN_PROGRESS") &&
          overlaps(startMs, endMs, new Date(l.start_time).getTime(), new Date(l.end_time).getTime())
      );
      if (busy) {
        throw new AppError(
          409,
          `${inst.user?.full_name || "Selected instructor"} was just booked for this time. Please pick another slot or instructor.`,
          "INSTRUCTOR_BUSY"
        );
      }
      chosenInstructor = inst;
    } else {
      const free = ctx.instructors.filter((inst) => {
        if (inst.is_on_leave) return false;
        if (payload.vehicle_kind === "CAR" && !inst.can_teach_car) return false;
        if (payload.vehicle_kind === "SCOOTER" && !inst.can_teach_scooter) return false;
        if (payload.female_only && inst.user?.gender !== "FEMALE") return false;
        const [shiftStart, shiftEnd] = SHIFT_WINDOWS[inst.shift] || SHIFT_WINDOWS.FULL_DAY;
        if (startMin < shiftStart || endMin > shiftEnd) return false;
        return !ctx.existingLessons.some(
          (l) =>
            l.instructor_id === inst.id &&
            (l.status === "SCHEDULED" || l.status === "IN_PROGRESS") &&
            overlaps(startMs, endMs, new Date(l.start_time).getTime(), new Date(l.end_time).getTime())
        );
      });
      if (free.length === 0) {
        throw new AppError(
          409,
          payload.female_only
            ? "No woman instructor is available at this time. Please try another slot."
            : "No instructor is available at this time. Please pick another slot.",
          "SLOT_UNAVAILABLE"
        );
      }
      chosenInstructor = free[0];
    }

    // 6. Validate explicitly selected vehicle (or pick learner's primary/first free vehicle)
    let chosenVehicle = null;
    if (payload.vehicle_id) {
      const veh = ctx.vehicles.find((v) => v.id === payload.vehicle_id);
      if (!veh) {
        throw new AppError(404, "Selected vehicle was not found.", "VEHICLE_NOT_FOUND");
      }
      if (veh.vehicle_kind !== payload.vehicle_kind) {
        throw new AppError(400, "Selected vehicle does not match the lesson type.", "VEHICLE_KIND_MISMATCH");
      }
      if (veh.status !== "AVAILABLE") {
        throw new AppError(409, `${veh.code} is currently unavailable (${veh.status.toLowerCase()}).`, "VEHICLE_UNAVAILABLE");
      }
      const vehBusy = ctx.existingLessons.some(
        (l) =>
          l.vehicle_id === veh.id &&
          (l.status === "SCHEDULED" || l.status === "IN_PROGRESS") &&
          overlaps(startMs, endMs, new Date(l.start_time).getTime(), new Date(l.end_time).getTime())
      );
      if (vehBusy) {
        throw new AppError(
          409,
          `${veh.code} was just booked for this time. Please choose another vehicle.`,
          "VEHICLE_BUSY"
        );
      }
      chosenVehicle = veh;
    } else {
      const freeVehs = ctx.vehicles
        .filter((v) => v.vehicle_kind === payload.vehicle_kind && v.status === "AVAILABLE")
        .filter(
          (v) =>
            !ctx.existingLessons.some(
              (l) =>
                l.vehicle_id === v.id &&
                (l.status === "SCHEDULED" || l.status === "IN_PROGRESS") &&
                overlaps(startMs, endMs, new Date(l.start_time).getTime(), new Date(l.end_time).getTime())
            )
        );
      if (freeVehs.length === 0) {
        throw new AppError(
          409,
          `No ${payload.vehicle_kind.toLowerCase()} is available at this time.`,
          "NO_VEHICLE"
        );
      }
      chosenVehicle =
        freeVehs.find((v) => v.id === ctx.learner.primary_vehicle_id) || freeVehs[0];
    }

    const isExtra = !matchingEnrollment || (matchingEnrollment.lessons_remaining || 0) <= 0;

    const { data: inserted, error: insertErr } = await supabase
      .from("lessons")
      .insert({
        enrollment_id: matchingEnrollment?.id || null,
        learner_id: ctx.learner.id,
        instructor_id: chosenInstructor.id,
        vehicle_id: chosenVehicle.id,
        lesson_kind: isExtra ? "EXTRA" : "REGULAR",
        status: "SCHEDULED",
        start_time: startDate.toISOString(),
        end_time: endDate.toISOString(),
        duration_mins: payload.duration_mins,
        pickup_required: payload.pickup_required,
        pickup_address: resolvedPickupAddress,
        is_extra_lesson: isExtra,
        extra_fee_charged: isExtra ? env.extraLessonFeeInr : 0,
      })
      .select("id, start_time, end_time, status, is_extra_lesson, extra_fee_charged")
      .single();

    if (insertErr) {
      throw new AppError(
        409,
        "That instructor or vehicle was just booked by someone else. Please pick another option.",
        "SLOT_CONFLICT"
      );
    }

    // #8: Post-insert race-safety verification for partial-payment unlocked lesson cap.
    if (!isExtra && access.payment_status === "PARTIAL") {
      const { count: currentUsed } = await supabase
        .from("lessons")
        .select("id", { count: "exact", head: true })
        .eq("enrollment_id", matchingEnrollment.id)
        .in("status", CONSUMING_LESSON_STATUSES);

      if ((currentUsed || 0) > access.unlocked_lessons) {
        await supabase.from("lessons").delete().eq("id", inserted.id);
        throw new AppError(
          409,
          "Another booking just used your last unlocked lesson. Pay the next installment to unlock more lessons.",
          "CONCURRENT_QUOTA_EXCEEDED"
        );
      }
    }

    wsManager.broadcastEvent(
      "lesson.booked",
      {
        lesson_id: inserted.id,
        learner_id: ctx.learner.id,
        instructor_id: chosenInstructor.id,
        vehicle_code: chosenVehicle.code,
        start_time: inserted.start_time,
      },
      { targetRoles: ["ADMIN", "STAFF", "INSTRUCTOR", "PARENT"] }
    );

    const fmt = new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    });

    return sendSuccess(
      res,
      {
        lesson: inserted,
        label: `${fmt.format(startDate)} – ${fmt.format(endDate)}`,
        assignment: {
          instructor: {
            id: chosenInstructor.id,
            full_name: chosenInstructor.user?.full_name || "Instructor",
            gender: chosenInstructor.user?.gender || "OTHER",
          },
          vehicle: {
            id: chosenVehicle.id,
            code: chosenVehicle.code,
            model_name: chosenVehicle.model_name,
            registration_no: chosenVehicle.registration_no,
          },
        },
      },
      "Lesson booked successfully",
      201
    );
  } catch (err) {
    return next(err);
  }
});

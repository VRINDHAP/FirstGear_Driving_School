// Sooraj (Learner Portal) — Supabase queries & business logic.
import { env } from "../../config/env.js";
import { supabase } from "../../config/supabase.js";
import { isLateCancellation } from "../../utils/businessRules.js";
import { AppError } from "../../utils/response.js";
import { wsManager } from "../../utils/websocket.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function hasTimeOverlap(startA, endA, startB, endB) {
  return new Date(startA).getTime() < new Date(endB).getTime() &&
    new Date(startA).getTime() > new Date(startB).getTime()
    ? true
    : new Date(startA).getTime() < new Date(endB).getTime() &&
      new Date(endA).getTime() > new Date(startB).getTime();
}

async function requireLearner(user, columns = "id") {
  const { data: learner, error } = await supabase
    .from("learners")
    .select(columns)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");
  return learner;
}

export async function getDashboardSummary(user) {
  const { data: learner, error } = await supabase
    .from("learners")
    .select("id, kyc_verified, address, pickup_address")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const [enrollmentRes, invoicesRes, licenceRes] = await Promise.all([
    supabase
      .from("enrollments")
      .select("total_lessons, lessons_completed, lessons_remaining")
      .eq("learner_id", learner.id)
      .eq("status", "ACTIVE")
      .maybeSingle(),
    supabase.from("invoices").select("balance_due").eq("learner_id", learner.id),
    supabase.from("licence_applications").select("stage").eq("learner_id", learner.id).limit(1).maybeSingle(),
  ]);

  const balanceDue = (invoicesRes.data || []).reduce((s, r) => s + Number(r.balance_due || 0), 0);

  return {
    total_lessons: enrollmentRes.data?.total_lessons || 0,
    lessons_completed: enrollmentRes.data?.lessons_completed || 0,
    lessons_remaining: enrollmentRes.data?.lessons_remaining || 0,
    kyc_verified: Boolean(learner.kyc_verified),
    balance_due_inr: Number(balanceDue.toFixed(2)),
    licence_stage: licenceRes.data?.stage || null,
    address: learner.address,
    pickup_address: learner.pickup_address,
  };
}

export async function getLearnerProfile(user) {
  const [learnerRes, userRes] = await Promise.all([
    supabase
      .from("learners")
      .select(
        `
        date_of_birth,
        address,
        pickup_address,
        needs_pickup,
        prefers_female_instructor,
        has_existing_ll,
        id_proof_url,
        address_proof_url,
        photo_url,
        digital_signature_url,
        enrollment_signed_at,
        kyc_verified
        `
      )
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("users")
      .select("gender")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (learnerRes.error) throw new AppError(500, learnerRes.error.message, "DB_ERROR");
  if (userRes.error) throw new AppError(500, userRes.error.message, "DB_ERROR");
  if (!learnerRes.data) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  return {
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    ...learnerRes.data,
    gender: userRes.data?.gender || null,
  };
}

export async function updateLearnerProfile(user, payload) {
  const learnerFields = [
    "date_of_birth",
    "address",
    "pickup_address",
    "needs_pickup",
    "prefers_female_instructor",
    "has_existing_ll",
  ];

  const learnerUpdates = {};
  for (const field of learnerFields) {
    if (payload[field] !== undefined) {
      learnerUpdates[field] = payload[field];
    }
  }

  const hasGenderUpdate = payload.gender !== undefined;

  if (Object.keys(learnerUpdates).length === 0 && !hasGenderUpdate) {
    throw new AppError(400, "No valid fields provided to update", "BAD_REQUEST");
  }

  if (Object.keys(learnerUpdates).length > 0) {
    const { error } = await supabase
      .from("learners")
      .update(learnerUpdates)
      .eq("user_id", user.id);

    if (error) throw new AppError(500, error.message, "DB_ERROR");
  }

  if (hasGenderUpdate) {
    const { error } = await supabase
      .from("users")
      .update({ gender: payload.gender })
      .eq("id", user.id);

    if (error) throw new AppError(500, error.message, "DB_ERROR");
  }

  return getLearnerProfile(user);
}

export async function getLearnerLessons(user) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: lessons, error } = await supabase
    .from("lessons")
    .select(
      `
      id,
      lesson_kind,
      status,
      start_time,
      end_time,
      duration_mins,
      pickup_required,
      pickup_address,
      is_extra_lesson,
      extra_fee_charged,
      cancelled_at,
      cancellation_reason,
      vehicles ( id, code, model_name, registration_no, vehicle_kind ),
      instructors ( id, users ( full_name, phone, gender ) )
      `
    )
    .eq("learner_id", learner.id)
    .order("start_time", { ascending: true });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return lessons || [];
}

export async function getLearnerProgress(user) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: progressLogs, error } = await supabase
    .from("lesson_progress")
    .select(
      `
      id,
      lesson_id,
      steering_score,
      clutch_control_score,
      gear_shifting_score,
      reverse_parking_score,
      hill_start_score,
      traffic_rules_score,
      overall_rating,
      skills_practised,
      instructor_notes,
      next_lesson_focus,
      created_at,
      lessons ( start_time, end_time, lesson_kind ),
      instructors ( id, users ( full_name ) )
      `
    )
    .eq("learner_id", learner.id)
    .order("created_at", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return progressLogs || [];
}

export async function getLearnerPayments(user) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: invoices, error } = await supabase
    .from("invoices")
    .select(
      `
      id,
      invoice_number,
      school_fee,
      cgst_amount,
      sgst_amount,
      govt_rto_fee,
      total_amount,
      amount_paid,
      balance_due,
      status,
      due_date,
      created_at,
      payments ( id, amount, method, reference_no, paid_at )
      `
    )
    .eq("learner_id", learner.id)
    .order("created_at", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return invoices || [];
}

export async function getLearnerInvoiceById(user, invoiceId) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: invoice, error } = await supabase
    .from("invoices")
    .select(
      `
      id,
      invoice_number,
      school_fee,
      cgst_amount,
      sgst_amount,
      govt_rto_fee,
      total_amount,
      amount_paid,
      balance_due,
      status,
      due_date,
      created_at,
      payments ( id, amount, method, reference_no, paid_at )
      `
    )
    .eq("id", invoiceId)
    .eq("learner_id", learner.id)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!invoice) throw new AppError(404, "Invoice not found", "NOT_FOUND");

  return invoice;
}

export async function getLearnerLicence(user) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: licence, error } = await supabase
    .from("licence_applications")
    .select(
      `
      id,
      stage,
      rto_office,
      ll_application_no,
      ll_number,
      ll_issue_date,
      dl_eligible_date,
      ll_expiry_date,
      dl_test_date,
      dl_number,
      attempt_count,
      review_rating,
      review_text,
      next_course_offered,
      notes,
      updated_at,
      vehicles:test_vehicle_id ( id, code, model_name, registration_no )
      `
    )
    .eq("learner_id", learner.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return licence || null;
}

export async function submitLicenceReview(user, { review_rating, review_text }) {
  const rating = Number(review_rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AppError(400, "review_rating must be an integer between 1 and 5", "BAD_REQUEST");
  }

  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: licence, error: findError } = await supabase
    .from("licence_applications")
    .select("id, stage")
    .eq("learner_id", learner.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (findError) throw new AppError(500, findError.message, "DB_ERROR");
  if (!licence) throw new AppError(404, "Licence application not found", "NOT_FOUND");
  if (licence.stage !== "DL_PASSED") {
    throw new AppError(400, "Reviews can only be submitted after passing the DL test", "BAD_REQUEST");
  }

  const { error: updateError } = await supabase
    .from("licence_applications")
    .update({
      review_rating: rating,
      review_text: review_text ?? null,
    })
    .eq("id", licence.id);

  if (updateError) throw new AppError(500, updateError.message, "DB_ERROR");

  return getLearnerLicence(user);
}

export async function getQuizQuestions(category) {
  let query = supabase
    .from("road_sign_questions")
    .select(
      "id, category, question_text, image_url, option_a, option_b, option_c, option_d"
    )
    .eq("is_active", true);

  if (category) {
    query = query.eq("category", category.toUpperCase());
  }

  const { data: questions, error } = await query;
  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return questions || [];
}

export async function submitQuizAttempt(user, { answers, duration_seconds = 0 }) {
  if (!Array.isArray(answers) || answers.length === 0) {
    throw new AppError(400, "answers must be a non-empty array", "BAD_REQUEST");
  }

  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const questionIds = answers.map((a) => a.question_id).filter(Boolean);
  const { data: questions, error: qError } = await supabase
    .from("road_sign_questions")
    .select("id, correct_option, explanation")
    .in("id", questionIds);

  if (qError) throw new AppError(500, qError.message, "DB_ERROR");

  const questionMap = new Map((questions || []).map((q) => [q.id, q]));

  let correctAnswers = 0;
  const feedback = answers.map((a) => {
    const q = questionMap.get(a.question_id);
    const selected = String(a.selected_option || "").toUpperCase();
    const isCorrect = Boolean(q && selected === q.correct_option);
    if (isCorrect) correctAnswers += 1;

    return {
      question_id: a.question_id,
      selected_option: selected,
      correct_option: q?.correct_option || null,
      is_correct: isCorrect,
      explanation: q?.explanation || null,
    };
  });

  const totalQuestions = answers.length;
  const scorePercent = Number(((correctAnswers / totalQuestions) * 100).toFixed(2));
  const passed = scorePercent >= 80;

  const { data: attempt, error: saveError } = await supabase
    .from("quiz_attempts")
    .insert({
      learner_id: learner.id,
      total_questions: totalQuestions,
      correct_answers: correctAnswers,
      score_percent: scorePercent,
      passed,
      duration_seconds: Math.max(0, Number(duration_seconds) || 0),
    })
    .select()
    .single();

  if (saveError) throw new AppError(500, saveError.message, "DB_ERROR");

  return {
    attempt,
    feedback,
  };
}

export async function getQuizAttempts(user) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: attempts, error } = await supabase
    .from("quiz_attempts")
    .select(
      "id, total_questions, correct_answers, score_percent, passed, duration_seconds, attempted_at"
    )
    .eq("learner_id", learner.id)
    .order("attempted_at", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  const list = attempts || [];
  const recentThree = list.slice(0, 3);
  const avgRecent =
    recentThree.length > 0
      ? recentThree.reduce((s, a) => s + Number(a.score_percent || 0), 0) / recentThree.length
      : 0;
  const isTestReady = recentThree.length > 0 && avgRecent >= 80;

  return {
    attempts: list,
    is_test_ready: isTestReady,
  };
}

export async function saveLearnerDocuments(user, payload) {
  const learner = await requireLearner(user, "id");
  const allowedFields = ["id_proof_url", "address_proof_url", "photo_url"];
  const updates = {};

  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      updates[field] = payload[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(
      400,
      "Provide at least one document URL (id_proof_url, address_proof_url, photo_url)",
      "BAD_REQUEST"
    );
  }

  const { error } = await supabase
    .from("learners")
    .update(updates)
    .eq("id", learner.id);

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return getLearnerProfile(user);
}

export async function saveLearnerSignature(user, { digital_signature_url }) {
  if (!digital_signature_url || typeof digital_signature_url !== "string") {
    throw new AppError(400, "digital_signature_url is required", "BAD_REQUEST");
  }

  const learner = await requireLearner(user, "id");
  const { error } = await supabase
    .from("learners")
    .update({
      digital_signature_url,
      enrollment_signed_at: new Date().toISOString(),
    })
    .eq("id", learner.id);

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return getLearnerProfile(user);
}

export async function getAvailableSlots({ date, vehicle_type, female_only }) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new AppError(400, "date must be in YYYY-MM-DD format", "BAD_REQUEST");
  }

  const vehicleKind = String(vehicle_type || "").toUpperCase();
  if (vehicleKind !== "CAR" && vehicleKind !== "SCOOTER") {
    throw new AppError(400, "vehicle_type must be CAR or SCOOTER", "BAD_REQUEST");
  }

  const femaleOnly = String(female_only).toLowerCase() === "true";
  const durationMins = vehicleKind === "CAR" ? 45 : 30;
  const durationMs = durationMins * 60 * 1000;

  // Working hours: 06:00 to 20:00 IST (UTC+05:30)
  const [year, month, day] = date.split("-").map(Number);
  const windowStartMs = Date.UTC(year, month - 1, day, 6, 0, 0) - IST_OFFSET_MS;
  const windowEndMs = Date.UTC(year, month - 1, day, 20, 0, 0) - IST_OFFSET_MS;
  const windowStartIso = new Date(windowStartMs).toISOString();
  const windowEndIso = new Date(windowEndMs).toISOString();

  const instructorCol = vehicleKind === "CAR" ? "can_teach_car" : "can_teach_scooter";

  const [instructorsRes, vehiclesRes, lessonsRes] = await Promise.all([
    supabase
      .from("instructors")
      .select("id, users ( full_name, gender )")
      .eq("is_on_leave", false)
      .eq(instructorCol, true),
    supabase
      .from("vehicles")
      .select("id, code, model_name, registration_no")
      .eq("vehicle_kind", vehicleKind)
      .eq("status", "AVAILABLE"),
    supabase
      .from("lessons")
      .select("instructor_id, vehicle_id, start_time, end_time")
      .in("status", ["SCHEDULED", "IN_PROGRESS"])
      .lt("start_time", windowEndIso)
      .gt("end_time", windowStartIso),
  ]);

  if (instructorsRes.error) throw new AppError(500, instructorsRes.error.message, "DB_ERROR");
  if (vehiclesRes.error) throw new AppError(500, vehiclesRes.error.message, "DB_ERROR");
  if (lessonsRes.error) throw new AppError(500, lessonsRes.error.message, "DB_ERROR");

  const instructors = (instructorsRes.data || []).filter((inst) =>
    femaleOnly ? inst.users?.gender === "FEMALE" : true
  );
  const vehicles = vehiclesRes.data || [];
  const existingLessons = lessonsRes.data || [];

  if (instructors.length === 0 || vehicles.length === 0) {
    return [];
  }

  const nowMs = Date.now();
  const slots = [];

  for (let startMs = windowStartMs; startMs + durationMs <= windowEndMs; startMs += durationMs) {
    if (startMs <= nowMs) continue;

    const endMs = startMs + durationMs;
    const freeInstructors = instructors.filter(
      (inst) =>
        !existingLessons.some(
          (l) => l.instructor_id === inst.id && hasTimeOverlap(startMs, endMs, l.start_time, l.end_time)
        )
    );
    const freeVehicles = vehicles.filter(
      (veh) =>
        !existingLessons.some(
          (l) => l.vehicle_id === veh.id && hasTimeOverlap(startMs, endMs, l.start_time, l.end_time)
        )
    );

    if (freeInstructors.length > 0 && freeVehicles.length > 0) {
      slots.push({
        start_time: new Date(startMs).toISOString(),
        end_time: new Date(endMs).toISOString(),
        duration_mins: durationMins,
        available_instructors: freeInstructors.map((i) => ({
          id: i.id,
          full_name: i.users?.full_name || "Instructor",
          gender: i.users?.gender || "OTHER",
        })),
        available_vehicles: freeVehicles,
      });
    }
  }

  return slots;
}

export async function bookLearnerLesson(user, payload) {
  const {
    instructor_id,
    vehicle_id,
    start_time,
    duration_mins,
    lesson_kind = "REGULAR",
    pickup_required = false,
    pickup_address = null,
  } = payload;

  if (!instructor_id || !vehicle_id || !start_time) {
    throw new AppError(400, "instructor_id, vehicle_id, and start_time are required", "BAD_REQUEST");
  }

  const startDate = new Date(start_time);
  if (Number.isNaN(startDate.getTime()) || startDate.getTime() <= Date.now()) {
    throw new AppError(400, "start_time must be a valid future timestamp", "BAD_REQUEST");
  }

  const learner = await requireLearner(user, "id, pickup_address");

  const [instructorRes, vehicleRes, enrollmentRes] = await Promise.all([
    supabase
      .from("instructors")
      .select("id, user_id, is_on_leave")
      .eq("id", instructor_id)
      .maybeSingle(),
    supabase
      .from("vehicles")
      .select("id, vehicle_kind, status")
      .eq("id", vehicle_id)
      .maybeSingle(),
    supabase
      .from("enrollments")
      .select("id, lessons_remaining")
      .eq("learner_id", learner.id)
      .eq("status", "ACTIVE")
      .maybeSingle(),
  ]);

  if (instructorRes.error) throw new AppError(500, instructorRes.error.message, "DB_ERROR");
  if (!instructorRes.data) throw new AppError(404, "Instructor not found", "NOT_FOUND");
  if (instructorRes.data.is_on_leave) {
    throw new AppError(409, "Instructor is currently on leave", "CONFLICT");
  }

  if (vehicleRes.error) throw new AppError(500, vehicleRes.error.message, "DB_ERROR");
  if (!vehicleRes.data) throw new AppError(404, "Vehicle not found", "NOT_FOUND");
  if (vehicleRes.data.status !== "AVAILABLE") {
    throw new AppError(409, "Vehicle is not available for booking", "CONFLICT");
  }

  const defaultDuration =
    lesson_kind === "REFRESHER" ? 60 : vehicleRes.data.vehicle_kind === "CAR" ? 45 : 30;
  const durationMins = Number(duration_mins) || defaultDuration;
  const endDate = new Date(startDate.getTime() + durationMins * 60 * 1000);

  // Check zero overlap for instructor, vehicle, or learner
  const { data: conflicts, error: conflictError } = await supabase
    .from("lessons")
    .select("id, instructor_id, vehicle_id, learner_id")
    .in("status", ["SCHEDULED", "IN_PROGRESS"])
    .lt("start_time", endDate.toISOString())
    .gt("end_time", startDate.toISOString())
    .or(
      `instructor_id.eq.${instructor_id},vehicle_id.eq.${vehicle_id},learner_id.eq.${learner.id}`
    );

  if (conflictError) throw new AppError(500, conflictError.message, "DB_ERROR");
  if (conflicts && conflicts.length > 0) {
    throw new AppError(409, "Selected slot conflicts with an existing lesson", "SLOT_CONFLICT");
  }

  const enrollment = enrollmentRes.data;
  const hasQuota = enrollment && enrollment.lessons_remaining > 0;
  const isExtraLesson = !hasQuota;
  const extraFeeCharged = isExtraLesson ? env.extraLessonFeeInr : 0;

  const { data: created, error: insertError } = await supabase
    .from("lessons")
    .insert({
      enrollment_id: enrollment?.id || null,
      learner_id: learner.id,
      instructor_id,
      vehicle_id,
      lesson_kind,
      status: "SCHEDULED",
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      duration_mins: durationMins,
      pickup_required: Boolean(pickup_required),
      pickup_address: pickup_required ? pickup_address || learner.pickup_address : null,
      is_extra_lesson: isExtraLesson,
      extra_fee_charged: extraFeeCharged,
    })
    .select()
    .single();

  if (insertError) {
    if (insertError.code === "23P01") {
      throw new AppError(409, "Slot was just booked by someone else", "SLOT_CONFLICT");
    }
    throw new AppError(500, insertError.message, "DB_ERROR");
  }

  if (hasQuota) {
    const { error: decError } = await supabase
      .from("enrollments")
      .update({ lessons_remaining: enrollment.lessons_remaining - 1 })
      .eq("id", enrollment.id);

    if (decError) throw new AppError(500, decError.message, "DB_ERROR");
  }

  wsManager.broadcastEvent(
    "lesson.booked",
    { lesson: created },
    { targetRoles: ["ADMIN", "STAFF"], targetUserIds: [user.id, instructorRes.data.user_id] }
  );

  return created;
}

export async function rescheduleLearnerLesson(user, lessonId, { start_time, duration_mins }) {
  if (!start_time) {
    throw new AppError(400, "start_time is required", "BAD_REQUEST");
  }

  const startDate = new Date(start_time);
  if (Number.isNaN(startDate.getTime()) || startDate.getTime() <= Date.now()) {
    throw new AppError(400, "start_time must be a valid future timestamp", "BAD_REQUEST");
  }

  const learner = await requireLearner(user, "id");

  const { data: lesson, error: findError } = await supabase
    .from("lessons")
    .select("id, instructor_id, vehicle_id, duration_mins, status, instructors ( user_id )")
    .eq("id", lessonId)
    .eq("learner_id", learner.id)
    .maybeSingle();

  if (findError) throw new AppError(500, findError.message, "DB_ERROR");
  if (!lesson) throw new AppError(404, "Lesson not found", "NOT_FOUND");
  if (lesson.status !== "SCHEDULED") {
    throw new AppError(400, "Only SCHEDULED lessons can be rescheduled", "BAD_REQUEST");
  }

  const newDuration = Number(duration_mins) || lesson.duration_mins;
  const endDate = new Date(startDate.getTime() + newDuration * 60 * 1000);

  const { data: conflicts, error: conflictError } = await supabase
    .from("lessons")
    .select("id")
    .neq("id", lesson.id)
    .in("status", ["SCHEDULED", "IN_PROGRESS"])
    .lt("start_time", endDate.toISOString())
    .gt("end_time", startDate.toISOString())
    .or(
      `instructor_id.eq.${lesson.instructor_id},vehicle_id.eq.${lesson.vehicle_id},learner_id.eq.${learner.id}`
    );

  if (conflictError) throw new AppError(500, conflictError.message, "DB_ERROR");
  if (conflicts && conflicts.length > 0) {
    throw new AppError(409, "New time slot conflicts with an existing lesson", "SLOT_CONFLICT");
  }

  const { data: updated, error: updateError } = await supabase
    .from("lessons")
    .update({
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      duration_mins: newDuration,
    })
    .eq("id", lesson.id)
    .select()
    .single();

  if (updateError) {
    if (updateError.code === "23P01") {
      throw new AppError(409, "New slot was just booked by someone else", "SLOT_CONFLICT");
    }
    throw new AppError(500, updateError.message, "DB_ERROR");
  }

  const targetUserIds = [user.id];
  if (lesson.instructors?.user_id) targetUserIds.push(lesson.instructors.user_id);

  wsManager.broadcastEvent(
    "lesson.rescheduled",
    { lesson: updated },
    { targetRoles: ["ADMIN", "STAFF"], targetUserIds }
  );

  return updated;
}

export async function cancelLearnerLesson(user, lessonId, { reason = null } = {}) {
  const learner = await requireLearner(user, "id");

  const { data: lesson, error: findError } = await supabase
    .from("lessons")
    .select("id, enrollment_id, start_time, status, is_extra_lesson, instructors ( user_id )")
    .eq("id", lessonId)
    .eq("learner_id", learner.id)
    .maybeSingle();

  if (findError) throw new AppError(500, findError.message, "DB_ERROR");
  if (!lesson) throw new AppError(404, "Lesson not found", "NOT_FOUND");
  if (lesson.status !== "SCHEDULED") {
    throw new AppError(400, "Only SCHEDULED lessons can be cancelled", "BAD_REQUEST");
  }

  const cancelledAt = new Date();
  const isLate = isLateCancellation(lesson.start_time, cancelledAt);
  const nextStatus = isLate ? "LATE_CANCELLED" : "CANCELLED";

  const { data: updated, error: updateError } = await supabase
    .from("lessons")
    .update({
      status: nextStatus,
      cancelled_at: cancelledAt.toISOString(),
      cancellation_reason: reason,
    })
    .eq("id", lesson.id)
    .select()
    .single();

  if (updateError) throw new AppError(500, updateError.message, "DB_ERROR");

  // Refund 1 lesson only if cancelled >= 3 hours before start and not an extra paid lesson
  let quotaRefunded = false;
  if (!isLate && !lesson.is_extra_lesson && lesson.enrollment_id) {
    const { data: enrollment } = await supabase
      .from("enrollments")
      .select("id, lessons_remaining")
      .eq("id", lesson.enrollment_id)
      .maybeSingle();

    if (enrollment) {
      await supabase
        .from("enrollments")
        .update({ lessons_remaining: enrollment.lessons_remaining + 1 })
        .eq("id", enrollment.id);
      quotaRefunded = true;
    }
  }

  const targetUserIds = [user.id];
  if (lesson.instructors?.user_id) targetUserIds.push(lesson.instructors.user_id);

  wsManager.broadcastEvent(
    "lesson.cancelled",
    { lesson: updated, is_late_cancellation: isLate, quota_refunded: quotaRefunded },
    { targetRoles: ["ADMIN", "STAFF"], targetUserIds }
  );

  return {
    lesson: updated,
    is_late_cancellation: isLate,
    quota_refunded: quotaRefunded,
    message: isLate
      ? "Cancelled within 3 hours — counts as 1 lesson from your quota."
      : "Lesson cancelled — 1 lesson refunded to your quota.",
  };
}

// Sooraj (Learner Portal) — Supabase queries & business logic.
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";

export async function getDashboardSummary(user) {
  const { data: learner, error } = await supabase
    .from("learners")
    .select("id, kyc_verified")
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
  };
}

export async function getLearnerProfile(user) {
  const { data: learner, error } = await supabase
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
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  return {
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    ...learner,
  };
}

export async function updateLearnerProfile(user, payload) {
  const allowedFields = [
    "date_of_birth",
    "address",
    "pickup_address",
    "needs_pickup",
    "prefers_female_instructor",
    "has_existing_ll",
  ];

  const updates = {};
  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      updates[field] = payload[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(400, "No valid fields provided to update", "BAD_REQUEST");
  }

  const { error } = await supabase
    .from("learners")
    .update(updates)
    .eq("user_id", user.id);

  if (error) throw new AppError(500, error.message, "DB_ERROR");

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

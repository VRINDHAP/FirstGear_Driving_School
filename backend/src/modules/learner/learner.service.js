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

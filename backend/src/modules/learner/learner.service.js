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

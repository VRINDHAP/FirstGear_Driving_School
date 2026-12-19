// Vrindha (Parent Portal) — Supabase queries & strict parent-child ownership guard.
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";

export async function verifyParentOwnsLearner(parentUserId, learnerId) {
  const { data: learner, error } = await supabase
    .from("learners")
    .select("id, user_id, parent_user_id")
    .eq("id", learnerId)
    .eq("parent_user_id", parentUserId)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!learner) {
    throw new AppError(403, "You are not authorized to view this learner's records", "FORBIDDEN");
  }
  return learner;
}

export async function listLinkedChildren(parentUserId) {
  const { data: learners, error } = await supabase
    .from("learners")
    .select(`
      id,
      user:users!learners_user_id_fkey ( full_name ),
      enrollments ( lessons_completed, lessons_remaining, status ),
      invoices ( balance_due ),
      licence_applications ( stage )
    `)
    .eq("parent_user_id", parentUserId);

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return (learners || []).map((learner) => {
    const activeEnrollment = (learner.enrollments || []).find((e) => e.status === "ACTIVE");
    const balanceDue = (learner.invoices || []).reduce((s, r) => s + Number(r.balance_due || 0), 0);
    const latestLicence = (learner.licence_applications || [])[0];

    return {
      learner_id: learner.id,
      full_name: learner.user?.full_name || "Learner",
      lessons_completed: activeEnrollment?.lessons_completed || 0,
      lessons_remaining: activeEnrollment?.lessons_remaining || 0,
      balance_due_inr: Number(balanceDue.toFixed(2)),
      licence_stage: latestLicence?.stage || null,
    };
  });
}

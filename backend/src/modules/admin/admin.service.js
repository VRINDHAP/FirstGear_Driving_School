// Nandana (Owner / Admin Portal) — Supabase queries & business logic.
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Returns the IST (Asia/Kolkata, UTC+05:30) calendar parts and UTC boundary
 * ISO timestamps for today, last 7 days (week), and current month.
 */
function getIstDateContext(now = new Date()) {
  const ist = new Date(now.getTime() + IST_OFFSET_MS);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth();
  const day = ist.getUTCDate();

  const todayStartUtcMs = Date.UTC(year, month, day) - IST_OFFSET_MS;
  const weekStartUtcMs = Date.UTC(year, month, day - 6) - IST_OFFSET_MS;
  const monthStartUtcMs = Date.UTC(year, month, 1) - IST_OFFSET_MS;

  const todayDateStr = new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10);
  const expiryCutoffStr = new Date(Date.UTC(year, month, day + 30)).toISOString().slice(0, 10);

  return {
    todayUtcMidnightMs: Date.UTC(year, month, day),
    todayDateStr,
    expiryCutoffStr,
    periodStarts: {
      today: new Date(todayStartUtcMs).toISOString(),
      week: new Date(weekStartUtcMs).toISOString(),
      month: new Date(monthStartUtcMs).toISOString(),
    },
  };
}

export async function getDashboardSummary(period = "month") {
  const safePeriod = ["today", "week", "month"].includes(period) ? period : "month";
  const { todayUtcMidnightMs, expiryCutoffStr, periodStarts } = getIstDateContext();
  const periodStartIso = periodStarts[safePeriod];

  const [paymentsRes, duesRes, enrollmentsRes, vehiclesRes, licencesRes] = await Promise.all([
    supabase
      .from("payments")
      .select("amount")
      .gte("paid_at", periodStartIso),
    supabase
      .from("invoices")
      .select("balance_due")
      .in("status", ["UNPAID", "PARTIAL"]),
    supabase
      .from("enrollments")
      .select("id", { count: "exact", head: true })
      .eq("status", "ACTIVE"),
    supabase
      .from("vehicles")
      .select("id, code, registration_no, model_name, vehicle_kind, status, updated_at")
      .order("code", { ascending: true }),
    supabase
      .from("licence_applications")
      .select(
        "id, learner_id, stage, ll_number, ll_expiry_date, learner:learners(id, user:users!learners_user_id_fkey(full_name, phone))"
      )
      .not("ll_expiry_date", "is", null)
      .neq("stage", "DL_PASSED")
      .lte("ll_expiry_date", expiryCutoffStr)
      .order("ll_expiry_date", { ascending: true }),
  ]);

  if (paymentsRes.error) throw new AppError(500, paymentsRes.error.message, "DB_ERROR");
  if (duesRes.error) throw new AppError(500, duesRes.error.message, "DB_ERROR");
  if (enrollmentsRes.error) throw new AppError(500, enrollmentsRes.error.message, "DB_ERROR");
  if (vehiclesRes.error) throw new AppError(500, vehiclesRes.error.message, "DB_ERROR");
  if (licencesRes.error) throw new AppError(500, licencesRes.error.message, "DB_ERROR");

  const totalRevenue = (paymentsRes.data || []).reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const outstandingDues = (duesRes.data || []).reduce(
    (sum, r) => sum + Number(r.balance_due || 0),
    0
  );

  const vehicles = vehiclesRes.data || [];
  const carsCount = vehicles.filter((v) => v.vehicle_kind === "CAR").length;
  const scootersCount = vehicles.filter((v) => v.vehicle_kind === "SCOOTER").length;
  const availableVehicles = vehicles.filter((v) => v.status === "AVAILABLE").length;
  const inLessonVehicles = vehicles.filter((v) => v.status === "IN_LESSON").length;
  const maintenanceVehicles = vehicles.filter((v) => v.status === "MAINTENANCE").length;
  const breakdownList = vehicles.filter((v) => v.status === "BREAKDOWN");

  const allExpiringLicences = (licencesRes.data || []).map((row) => {
    const expiryMs = Date.parse(`${row.ll_expiry_date}T00:00:00Z`);
    const daysRemaining = Math.ceil((expiryMs - todayUtcMidnightMs) / MS_PER_DAY);
    return {
      id: row.id,
      learner_id: row.learner_id,
      learner_name: row.learner?.user?.full_name || "Unknown learner",
      learner_phone: row.learner?.user?.phone || null,
      ll_number: row.ll_number,
      stage: row.stage,
      ll_expiry_date: row.ll_expiry_date,
      days_remaining: daysRemaining,
    };
  });

  return {
    period: safePeriod,
    period_start: periodStartIso,
    total_revenue_inr: Number(totalRevenue.toFixed(2)),
    outstanding_dues_inr: Number(outstandingDues.toFixed(2)),
    active_learners: enrollmentsRes.count || 0,
    total_vehicles: vehicles.length,
    cars_count: carsCount,
    scooters_count: scootersCount,
    available_vehicles: availableVehicles,
    in_lesson_vehicles: inLessonVehicles,
    maintenance_vehicles: maintenanceVehicles,
    breakdown_vehicles: breakdownList.length,
    urgent_breakdowns: breakdownList.map((v) => ({
      id: v.id,
      code: v.code,
      registration_no: v.registration_no,
      model_name: v.model_name,
      vehicle_kind: v.vehicle_kind,
      updated_at: v.updated_at,
    })),
    expiring_licences_count: allExpiringLicences.length,
    expiring_licences: allExpiringLicences.slice(0, 5),
  };
}

export async function listLearners({ search = "", kycStatus = "all" } = {}) {
  let query = supabase
    .from("learners")
    .select(`
      id, kyc_verified, needs_pickup, prefers_female_instructor,
      has_existing_ll, id_proof_url, address_proof_url, photo_url,
      digital_signature_url, enrollment_signed_at, created_at,
      user:users!learners_user_id_fkey(id, full_name, email, phone, gender),
      parent:users!learners_parent_user_id_fkey(id, full_name, phone),
      enrollments(id, status, total_lessons, lessons_completed, lessons_remaining, course:courses(name, code)),
      invoices(total_amount, amount_paid, balance_due)
    `)
    .order("created_at", { ascending: false });

  if (kycStatus === "verified") query = query.eq("kyc_verified", true);
  if (kycStatus === "pending") query = query.eq("kyc_verified", false);

  const { data, error } = await query;
  if (error) throw new AppError(500, error.message, "DB_ERROR");

  const term = search.trim().toLowerCase();

  return (data || [])
    .map((l) => {
      const activeEnrollment =
        (l.enrollments || []).find((e) => e.status === "ACTIVE") ||
        (l.enrollments || [])[0] ||
        null;
      const totalPaid = (l.invoices || []).reduce((s, inv) => s + Number(inv.amount_paid || 0), 0);
      const balanceDue = (l.invoices || []).reduce((s, inv) => s + Number(inv.balance_due || 0), 0);
      const docsUploaded = [l.id_proof_url, l.address_proof_url, l.photo_url].filter(Boolean).length;

      return {
        id: l.id,
        full_name: l.user?.full_name || "Unknown",
        email: l.user?.email || "",
        phone: l.user?.phone || "",
        parent_name: l.parent?.full_name || null,
        course_name: activeEnrollment?.course?.name || "Not enrolled",
        lessons_completed: activeEnrollment?.lessons_completed ?? 0,
        total_lessons: activeEnrollment?.total_lessons ?? 0,
        enrollment_status: activeEnrollment?.status || null,
        kyc_verified: l.kyc_verified,
        docs_uploaded_count: docsUploaded,
        has_signature: Boolean(l.digital_signature_url),
        total_paid_inr: Number(totalPaid.toFixed(2)),
        balance_due_inr: Number(balanceDue.toFixed(2)),
        created_at: l.created_at,
      };
    })
    .filter((l) => {
      if (!term) return true;
      return (
        l.full_name.toLowerCase().includes(term) ||
        l.phone.toLowerCase().includes(term) ||
        l.email.toLowerCase().includes(term)
      );
    });
}

export async function getLearnerById(learnerId) {
  const { data, error } = await supabase
    .from("learners")
    .select(`
      id, user_id, date_of_birth, address, pickup_address,
      needs_pickup, prefers_female_instructor, has_existing_ll,
      id_proof_url, address_proof_url, photo_url, digital_signature_url,
      enrollment_signed_at, kyc_verified, created_at,
      user:users!learners_user_id_fkey(id, full_name, email, phone, gender),
      parent:users!learners_parent_user_id_fkey(id, full_name, email, phone),
      primary_vehicle:vehicles(id, code, model_name, registration_no),
      enrollments(id, status, total_lessons, lessons_completed, lessons_remaining, extra_lessons_taken, start_date, course:courses(name, code)),
      invoices(id, invoice_number, school_fee, cgst_amount, sgst_amount, govt_rto_fee, total_amount, amount_paid, balance_due, status, due_date, created_at),
      licence_applications(id, stage, ll_number, ll_issue_date, dl_eligible_date, ll_expiry_date, dl_test_date, dl_number, attempt_count)
    `)
    .eq("id", learnerId)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!data) throw new AppError(404, "Learner not found", "NOT_FOUND");
  return data;
}

export async function verifyLearnerKyc(learnerId, kycVerified) {
  const { data, error } = await supabase
    .from("learners")
    .update({ kyc_verified: kycVerified, updated_at: new Date().toISOString() })
    .eq("id", learnerId)
    .select("id, user_id, kyc_verified, updated_at")
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!data) throw new AppError(404, "Learner not found", "NOT_FOUND");

  await supabase.from("notifications").insert({
    user_id: data.user_id,
    title: kycVerified ? "KYC Verified" : "KYC Verification Updated",
    message: kycVerified
      ? "Your KYC documents have been verified by FirstGear Admin."
      : "Your KYC status was reset to pending. Please check your uploaded documents.",
    category: "GENERAL",
  });

  return data;
}

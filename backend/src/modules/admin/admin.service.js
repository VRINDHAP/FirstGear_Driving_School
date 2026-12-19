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

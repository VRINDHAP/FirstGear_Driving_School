// Nandana (Owner / Admin Portal) — Supabase queries & business logic.
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";

export async function getDashboardSummary(period = "month") {
  const [invoicesRes, enrollmentsRes, vehiclesRes, licencesRes] = await Promise.all([
    supabase.from("invoices").select("amount_paid, balance_due"),
    supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("status", "ACTIVE"),
    supabase.from("vehicles").select("status"),
    supabase
      .from("licence_applications")
      .select("id", { count: "exact", head: true })
      .not("ll_expiry_date", "is", null)
      .lte("ll_expiry_date", new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)),
  ]);

  if (invoicesRes.error) throw new AppError(500, invoicesRes.error.message, "DB_ERROR");
  if (enrollmentsRes.error) throw new AppError(500, enrollmentsRes.error.message, "DB_ERROR");
  if (vehiclesRes.error) throw new AppError(500, vehiclesRes.error.message, "DB_ERROR");
  if (licencesRes.error) throw new AppError(500, licencesRes.error.message, "DB_ERROR");

  const totalRevenue = (invoicesRes.data || []).reduce((s, r) => s + Number(r.amount_paid || 0), 0);
  const outstandingDues = (invoicesRes.data || []).reduce((s, r) => s + Number(r.balance_due || 0), 0);
  const availableVehicles = (vehiclesRes.data || []).filter((v) => v.status === "AVAILABLE").length;
  const breakdownVehicles = (vehiclesRes.data || []).filter((v) => v.status === "BREAKDOWN").length;

  return {
    period,
    total_revenue_inr: Number(totalRevenue.toFixed(2)),
    outstanding_dues_inr: Number(outstandingDues.toFixed(2)),
    active_learners: enrollmentsRes.count || 0,
    available_vehicles: availableVehicles,
    breakdown_vehicles: breakdownVehicles,
    expiring_licences_count: licencesRes.count || 0,
  };
}

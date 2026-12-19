// Vrindha (Staff / Tutor Desk) — Supabase queries & business logic.
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";

export async function getDashboardSummary() {
  const cutoff = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [enquiriesRes, kycRes, licencesRes, invoicesRes] = await Promise.all([
    supabase
      .from("enquiries")
      .select("id", { count: "exact", head: true })
      .in("status", ["NEW", "FOLLOW_UP", "TRIAL_BOOKED"]),
    supabase.from("learners").select("id", { count: "exact", head: true }).eq("kyc_verified", false),
    supabase
      .from("licence_applications")
      .select("id", { count: "exact", head: true })
      .not("ll_expiry_date", "is", null)
      .lte("ll_expiry_date", cutoff),
    supabase
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .in("status", ["UNPAID", "PARTIAL"]),
  ]);

  if (enquiriesRes.error) throw new AppError(500, enquiriesRes.error.message, "DB_ERROR");
  if (kycRes.error) throw new AppError(500, kycRes.error.message, "DB_ERROR");
  if (licencesRes.error) throw new AppError(500, licencesRes.error.message, "DB_ERROR");
  if (invoicesRes.error) throw new AppError(500, invoicesRes.error.message, "DB_ERROR");

  return {
    pending_enquiries_count: enquiriesRes.count || 0,
    pending_kyc_count: kycRes.count || 0,
    expiring_licences_count: licencesRes.count || 0,
    unpaid_invoices_count: invoicesRes.count || 0,
  };
}

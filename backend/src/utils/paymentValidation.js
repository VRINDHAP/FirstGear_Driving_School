/**
 * Payment reference / UTR uniqueness guard (#2).
 * Prevents the same UPI UTR, card slip, or receipt reference from being recorded twice.
 */
import { supabase } from "../config/supabase.js";
import { AppError } from "./response.js";

/**
 * Pure normalization helper for payment reference numbers.
 */
export function normalizePaymentRef(ref) {
  const cleaned = String(ref || "").trim();
  return cleaned.length > 0 ? cleaned.toUpperCase() : null;
}

/**
 * Throws 409 DUPLICATE_PAYMENT_REF if the reference number already exists in `payments`.
 */
export async function assertUniquePaymentReference(referenceNo) {
  const normalized = normalizePaymentRef(referenceNo);
  if (!normalized) return null;

  const { data: existing, error } = await supabase
    .from("payments")
    .select("id, invoice_id, paid_at")
    .ilike("reference_no", normalized)
    .limit(1)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (existing) {
    throw new AppError(
      409,
      `Payment reference "${normalized}" has already been recorded. Each transaction requires a unique UTR/reference number.`,
      "DUPLICATE_PAYMENT_REF"
    );
  }
  return normalized;
}

import { env } from "../config/env.js";

/**
 * FirstGear GST Rule:
 * - School fee attracts 18% GST (9% CGST + 9% SGST).
 * - Government RTO licence fee is pass-through (0% GST) and shown separately.
 */
export function calculateGstInvoice(schoolFee, govtRtoFee = 0) {
  const halfRate = env.gstRatePercent / 200;
  const base = Number(schoolFee) || 0;
  const rto = Number(govtRtoFee) || 0;
  const cgst = Number((base * halfRate).toFixed(2));
  const sgst = Number((base * halfRate).toFixed(2));
  const total = Number((base + cgst + sgst + rto).toFixed(2));

  return {
    school_fee: base,
    cgst_amount: cgst,
    sgst_amount: sgst,
    govt_rto_fee: rto,
    total_amount: total,
  };
}

/**
 * Returns true if cancellation occurs less than 3 hours before lesson start.
 */
export function isLateCancellation(lessonStartTime, cancelledAt = new Date()) {
  const startMs = new Date(lessonStartTime).getTime();
  const cancelMs = new Date(cancelledAt).getTime();
  const diffHours = (startMs - cancelMs) / (1000 * 60 * 60);
  return diffHours < env.lateCancellationHours;
}

/**
 * RTO Rules:
 * - Permanent Driving Licence test eligible after 30 days.
 * - Learner's Licence expires after 6 months (~180 days).
 */
export function computeLicenceDates(llIssueDateStr) {
  const issueDate = new Date(llIssueDateStr);
  const dlEligibleDate = new Date(issueDate);
  dlEligibleDate.setUTCDate(dlEligibleDate.getUTCDate() + env.llMinWaitDays);

  const llExpiryDate = new Date(issueDate);
  llExpiryDate.setUTCDate(llExpiryDate.getUTCDate() + env.llValidityMonths * 30);

  return {
    dl_eligible_date: dlEligibleDate.toISOString().slice(0, 10),
    ll_expiry_date: llExpiryDate.toISOString().slice(0, 10),
  };
}

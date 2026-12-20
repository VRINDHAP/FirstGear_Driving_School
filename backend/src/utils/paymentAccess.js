/**
 * Shared Payment-Gated Lesson Access, Age Compliance & Overdue Calculator.
 *
 * Covers:
 *   - Mandatory payment gate + pro-rata partial unlocking
 *   - Strict multi-course invoice isolation (#11)
 *   - Overbooked alert detection when invoice changes shrink unlocked count (#12)
 *   - RTO minimum age eligibility check (#14): 16+ for Scooter, 18+ for Car
 *   - Invoice overdue tracking (#19)
 */

export const CONSUMING_LESSON_STATUSES = [
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "LATE_CANCELLED",
  "NO_SHOW",
];

/**
 * Pure calculator returning unlocked, used, overbooked, and bookable lessons for an enrollment.
 */
export function computeLessonPaymentAccess({
  totalLessons,
  usedLessons = 0,
  totalAmount,
  amountPaid,
  balanceDue,
}) {
  const total = Math.max(0, Math.floor(Number(totalLessons || 0)));
  const used = Math.max(0, Math.floor(Number(usedLessons || 0)));
  const billed = Number(Math.max(0, Number(totalAmount || 0)).toFixed(2));
  const paid = Number(Math.max(0, Number(amountPaid || 0)).toFixed(2));
  const balance = Number(
    Math.max(
      0,
      balanceDue !== undefined && balanceDue !== null
        ? Number(balanceDue)
        : billed - paid
    ).toFixed(2)
  );

  // If no invoice/fee is billed yet or nothing paid, strictly lock booking.
  if (billed <= 0 || paid <= 0.01) {
    return {
      total_lessons: total,
      unlocked_lessons: 0,
      used_lessons: used,
      bookable_lessons_remaining: 0,
      locked_lessons: total,
      overbooked_by: used,
      has_overbooking_alert: used > 0,
      paid_ratio: 0,
      paid_percent: 0,
      payment_status: "UNPAID",
      can_book: false,
      block_reason: "PAYMENT_REQUIRED",
      block_message:
        billed > 0
          ? `Payment is required before booking lessons. Pay at least 50% (Rs. ${Math.min(
              balance,
              Number((billed * 0.5).toFixed(2))
            ).toFixed(2)}) or the full fee (Rs. ${billed.toFixed(2)}) to unlock lessons.`
          : "No course fee invoice found for this enrollment yet. Please contact the desk or pay to unlock lessons.",
    };
  }

  // Paid in full -> unlock 100% of lessons
  if (balance <= 0.01 || paid >= billed - 0.01) {
    const remaining = Math.max(0, total - used);
    const overbooked = Math.max(0, used - total);
    return {
      total_lessons: total,
      unlocked_lessons: total,
      used_lessons: used,
      bookable_lessons_remaining: remaining,
      locked_lessons: 0,
      overbooked_by: overbooked,
      has_overbooking_alert: overbooked > 0,
      paid_ratio: 1,
      paid_percent: 100,
      payment_status: "PAID",
      can_book: true,
      block_reason: null,
      block_message: null,
    };
  }

  // Partial payment -> strictly pro-rata unlocked lessons
  const ratio = Math.min(1, Math.max(0, paid / billed));
  const paidPercent = Math.min(99, Math.floor(ratio * 100));
  const unlocked = Math.min(total, Math.floor(total * ratio));
  const remaining = Math.max(0, unlocked - used);
  const locked = Math.max(0, total - unlocked);
  const overbooked = Math.max(0, used - unlocked);

  let blockReason = null;
  let blockMessage = null;
  if (unlocked <= 0) {
    blockReason = "INSUFFICIENT_PARTIAL_PAYMENT";
    blockMessage = `Your payment of Rs. ${paid.toFixed(2)} (${paidPercent}%) is not enough to unlock a lesson yet. Pay more to unlock lessons.`;
  } else if (remaining <= 0) {
    blockReason = "PARTIAL_LIMIT_REACHED";
    blockMessage =
      overbooked > 0
        ? `Notice: ${overbooked} booked lesson(s) exceed your currently unlocked quota (${unlocked}/${total}). Pay Rs. ${balance.toFixed(
            2
          )} (or next installment) to cover them and unlock more.`
        : `You have used all ${unlocked} of ${total} lessons unlocked by your partial payment (Rs. ${paid.toFixed(
            2
          )} paid of Rs. ${billed.toFixed(2)}). Pay Rs. ${balance.toFixed(
            2
          )} (or the next installment) to unlock the remaining ${locked} lesson(s).`;
  }

  return {
    total_lessons: total,
    unlocked_lessons: unlocked,
    used_lessons: used,
    bookable_lessons_remaining: remaining,
    locked_lessons: locked,
    overbooked_by: overbooked,
    has_overbooking_alert: overbooked > 0,
    paid_ratio: Number(ratio.toFixed(4)),
    paid_percent: paidPercent,
    payment_status: "PARTIAL",
    can_book: remaining > 0,
    block_reason: blockReason,
    block_message: blockMessage,
  };
}

/**
 * Resolves invoice totals strictly for a specific enrollment (#11).
 * Only falls back to legacy unlinked invoices (enrollment_id == null) when NO invoice
 * belongs directly to this enrollment AND NO other invoice uses enrollment_id linking.
 */
export function resolveInvoiceTotalsForEnrollment(enrollmentId, invoices = []) {
  const activeInvoices = (invoices || []).filter((inv) => inv.status !== "CANCELLED");
  const matched = activeInvoices.filter((inv) => inv.enrollment_id === enrollmentId);
  const anyLinkedExist = activeInvoices.some((inv) => Boolean(inv.enrollment_id));

  let pool = matched;
  if (matched.length === 0 && !anyLinkedExist) {
    // Legacy compatibility: only if none of this learner's invoices have enrollment_id populated
    pool = activeInvoices;
  }

  const totalAmount = pool.reduce((s, r) => s + Number(r.total_amount || 0), 0);
  const amountPaid = pool.reduce((s, r) => s + Number(r.amount_paid || 0), 0);
  const balanceDue = Math.max(
    0,
    pool.reduce(
      (s, r) => s + Number(r.balance_due ?? Number(r.total_amount || 0) - Number(r.amount_paid || 0)),
      0
    )
  );
  const primaryInvoice = pool[0] || null;
  return {
    invoice_id: primaryInvoice?.id || null,
    invoice_number: primaryInvoice?.invoice_number || null,
    due_date: primaryInvoice?.due_date || null,
    total_amount: Number(totalAmount.toFixed(2)),
    amount_paid: Number(amountPaid.toFixed(2)),
    balance_due: Number(balanceDue.toFixed(2)),
    has_invoice: pool.length > 0,
  };
}

/**
 * Checks Indian Motor Vehicles Act minimum age eligibility (#14):
 *   - Two-Wheeler (SCOOTER): minimum 16 years (gearless MCWOG)
 *   - Four-Wheeler (CAR):    minimum 18 years (LMV)
 * Returns { eligible, age, requiredAge, reason }.
 */
export function checkAgeEligibility(dateOfBirth, vehicleKind = "CAR", now = new Date()) {
  const requiredAge = vehicleKind === "SCOOTER" ? 16 : 18;
  if (!dateOfBirth) {
    return { eligible: true, age: null, requiredAge, missingDob: true, reason: null };
  }
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) {
    return { eligible: true, age: null, requiredAge, missingDob: true, reason: null };
  }
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const monthDiff = now.getUTCMonth() - dob.getUTCMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < dob.getUTCDate())) {
    age -= 1;
  }
  if (age < requiredAge) {
    return {
      eligible: false,
      age,
      requiredAge,
      missingDob: false,
      reason: `Minimum legal age for ${
        vehicleKind === "SCOOTER" ? "two-wheeler" : "car"
      } training is ${requiredAge} years (current age: ${age}).`,
    };
  }
  return { eligible: true, age, requiredAge, missingDob: false, reason: null };
}

/**
 * Computes overdue status for an unpaid/partial invoice (#19).
 */
export function computeOverdueStatus(dueDate, balanceDue, now = new Date()) {
  const balance = Number(balanceDue || 0);
  if (!dueDate || balance <= 0.01) {
    return { is_overdue: false, days_overdue: 0 };
  }
  const due = new Date(`${String(dueDate).slice(0, 10)}T23:59:59.000Z`);
  if (Number.isNaN(due.getTime()) || now.getTime() <= due.getTime()) {
    return { is_overdue: false, days_overdue: 0 };
  }
  const daysOverdue = Math.max(1, Math.floor((now.getTime() - due.getTime()) / 86_400_000));
  return { is_overdue: true, days_overdue: daysOverdue };
}

/**
 * Shared Payment-Gated Lesson Access Calculator.
 *
 * Business Rule:
 *   1. Learners CANNOT book lessons until at least a partial payment is made (amount_paid > 0).
 *   2. On partial payment, lessons are unlocked strictly pro-rata to the amount paid:
 *        unlocked_lessons = Math.floor(total_lessons * (amount_paid / total_amount))
 *   3. Once paid in full (balance_due <= 0.01), all course lessons are unlocked.
 *   4. Only non-cancelled lessons (COMPLETED, IN_PROGRESS, SCHEDULED, LATE_CANCELLED, NO_SHOW)
 *      count against unlocked lessons.
 */

export const CONSUMING_LESSON_STATUSES = [
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "LATE_CANCELLED",
  "NO_SHOW",
];

/**
 * Pure calculator returning unlocked, used, and bookable lessons for a course enrollment.
 * @param {object} params
 * @param {number} params.totalLessons       Course total lessons
 * @param {number} params.usedLessons        Non-cancelled lessons already booked/completed for this enrollment
 * @param {number} params.totalAmount        Total billed invoice amount (incl. GST + RTO fee)
 * @param {number} params.amountPaid         Total amount paid so far against this invoice
 * @param {number} params.balanceDue         Remaining unpaid balance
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
          : "No course fee invoice found yet. Select a course and make a payment to unlock lessons.",
    };
  }

  // Paid in full -> unlock 100% of lessons
  if (balance <= 0.01 || paid >= billed - 0.01) {
    const remaining = Math.max(0, total - used);
    return {
      total_lessons: total,
      unlocked_lessons: total,
      used_lessons: used,
      bookable_lessons_remaining: remaining,
      locked_lessons: 0,
      paid_ratio: 1,
      paid_percent: 100,
      payment_status: "PAID",
      can_book: true, // Full fee paid; if remaining === 0 learner can book extra paid lesson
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

  let blockReason = null;
  let blockMessage = null;
  if (unlocked <= 0) {
    blockReason = "INSUFFICIENT_PARTIAL_PAYMENT";
    blockMessage = `Your payment of Rs. ${paid.toFixed(2)} (${paidPercent}%) is not enough to unlock a lesson yet. Pay more to unlock lessons.`;
  } else if (remaining <= 0) {
    blockReason = "PARTIAL_LIMIT_REACHED";
    blockMessage = `You have used all ${unlocked} of ${total} lessons unlocked by your partial payment (Rs. ${paid.toFixed(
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
    paid_ratio: Number(ratio.toFixed(4)),
    paid_percent: paidPercent,
    payment_status: "PARTIAL",
    can_book: remaining > 0,
    block_reason: blockReason,
    block_message: blockMessage,
  };
}

/**
 * Resolves invoice totals for a specific enrollment, falling back to learner-wide
 * invoice totals if invoices were created without an `enrollment_id`.
 */
export function resolveInvoiceTotalsForEnrollment(enrollmentId, invoices = []) {
  const matched = invoices.filter((inv) => inv.enrollment_id === enrollmentId);
  const pool = matched.length > 0 ? matched : invoices;
  const totalAmount = pool.reduce((s, r) => s + Number(r.total_amount || 0), 0);
  const amountPaid = pool.reduce((s, r) => s + Number(r.amount_paid || 0), 0);
  const balanceDue = Math.max(
    0,
    pool.reduce((s, r) => s + Number(r.balance_due ?? Number(r.total_amount || 0) - Number(r.amount_paid || 0)), 0)
  );
  const primaryInvoice = pool[0] || null;
  return {
    invoice_id: primaryInvoice?.id || null,
    invoice_number: primaryInvoice?.invoice_number || null,
    total_amount: Number(totalAmount.toFixed(2)),
    amount_paid: Number(amountPaid.toFixed(2)),
    balance_due: Number(balanceDue.toFixed(2)),
    has_invoice: pool.length > 0,
  };
}

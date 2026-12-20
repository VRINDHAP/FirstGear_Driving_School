import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeLessonPaymentAccess,
  resolveInvoiceTotalsForEnrollment,
} from "../src/utils/paymentAccess.js";

describe("payment-gated lesson access rules", () => {
  it("blocks booking completely when nothing has been paid (UNPAID)", () => {
    const res = computeLessonPaymentAccess({
      totalLessons: 20,
      usedLessons: 0,
      totalAmount: 10000,
      amountPaid: 0,
      balanceDue: 10000,
    });
    assert.equal(res.payment_status, "UNPAID");
    assert.equal(res.unlocked_lessons, 0);
    assert.equal(res.bookable_lessons_remaining, 0);
    assert.equal(res.can_book, false);
    assert.equal(res.block_reason, "PAYMENT_REQUIRED");
  });

  it("unlocks strictly proportional lessons on 50% partial payment", () => {
    const res = computeLessonPaymentAccess({
      totalLessons: 20,
      usedLessons: 0,
      totalAmount: 10000,
      amountPaid: 5000,
      balanceDue: 5000,
    });
    assert.equal(res.payment_status, "PARTIAL");
    assert.equal(res.unlocked_lessons, 10);
    assert.equal(res.bookable_lessons_remaining, 10);
    assert.equal(res.locked_lessons, 10);
    assert.equal(res.can_book, true);
  });

  it("blocks booking once learner uses all lessons unlocked by partial payment", () => {
    const res = computeLessonPaymentAccess({
      totalLessons: 20,
      usedLessons: 10,
      totalAmount: 10000,
      amountPaid: 5000,
      balanceDue: 5000,
    });
    assert.equal(res.payment_status, "PARTIAL");
    assert.equal(res.unlocked_lessons, 10);
    assert.equal(res.bookable_lessons_remaining, 0);
    assert.equal(res.locked_lessons, 10);
    assert.equal(res.can_book, false);
    assert.equal(res.block_reason, "PARTIAL_LIMIT_REACHED");
  });

  it("unlocks more lessons immediately after a second partial payment", () => {
    const res = computeLessonPaymentAccess({
      totalLessons: 20,
      usedLessons: 10,
      totalAmount: 10000,
      amountPaid: 7500,
      balanceDue: 2500,
    });
    assert.equal(res.payment_status, "PARTIAL");
    assert.equal(res.unlocked_lessons, 15);
    assert.equal(res.bookable_lessons_remaining, 5);
    assert.equal(res.can_book, true);
  });

  it("unlocks 100% of lessons when paid in full", () => {
    const res = computeLessonPaymentAccess({
      totalLessons: 20,
      usedLessons: 12,
      totalAmount: 10000,
      amountPaid: 10000,
      balanceDue: 0,
    });
    assert.equal(res.payment_status, "PAID");
    assert.equal(res.unlocked_lessons, 20);
    assert.equal(res.bookable_lessons_remaining, 8);
    assert.equal(res.locked_lessons, 0);
    assert.equal(res.can_book, true);
  });

  it("floors pro-rata unlocked count fairly (e.g. 55% of 12 lessons = 6)", () => {
    const res = computeLessonPaymentAccess({
      totalLessons: 12,
      usedLessons: 0,
      totalAmount: 4000,
      amountPaid: 2200, // 55% -> 6.6 -> floor 6
      balanceDue: 1800,
    });
    assert.equal(res.unlocked_lessons, 6);
    assert.equal(res.locked_lessons, 6);
  });

  it("resolves enrollment-specific invoices before falling back to learner-wide invoices", () => {
    const invoices = [
      { id: "i1", invoice_number: "FG-1", enrollment_id: "e1", total_amount: 5000, amount_paid: 5000, balance_due: 0 },
      { id: "i2", invoice_number: "FG-2", enrollment_id: "e2", total_amount: 10000, amount_paid: 0, balance_due: 10000 },
    ];
    const e1 = resolveInvoiceTotalsForEnrollment("e1", invoices);
    assert.equal(e1.amount_paid, 5000);
    assert.equal(e1.balance_due, 0);

    const e2 = resolveInvoiceTotalsForEnrollment("e2", invoices);
    assert.equal(e2.amount_paid, 0);
    assert.equal(e2.balance_due, 10000);
  });
});

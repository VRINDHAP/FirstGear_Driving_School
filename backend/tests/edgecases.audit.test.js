import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { checkRateLimit } from "../src/middleware/rateLimit.js";
import { normalizePaymentRef } from "../src/utils/paymentValidation.js";
import { buildUniqueQuotationNumber } from "../src/utils/invoiceNumber.js";
import {
  checkAgeEligibility,
  computeLessonPaymentAccess,
  computeOverdueStatus,
  resolveInvoiceTotalsForEnrollment,
} from "../src/utils/paymentAccess.js";
import {
  signEmailVerifyToken,
  signPasswordResetToken,
  verifyEmailVerifyToken,
  verifyPasswordResetToken,
} from "../src/modules/auth/auth.service.js";

describe("audit fixes — rate limiting, tokens, uniqueness, compliance, overdue", () => {
  it("#4 rate limiter blocks after maxRequests and reports retryAfterSec", () => {
    const store = new Map();
    const now = 1_000_000;
    assert.equal(checkRateLimit({ store, key: "ip:1", maxRequests: 2, windowMs: 60_000, now }).allowed, true);
    assert.equal(checkRateLimit({ store, key: "ip:1", maxRequests: 2, windowMs: 60_000, now: now + 100 }).allowed, true);
    const blocked = checkRateLimit({ store, key: "ip:1", maxRequests: 2, windowMs: 60_000, now: now + 200 });
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSec >= 59);
  });

  it("#2 normalizes payment references case-insensitively", () => {
    assert.equal(normalizePaymentRef("  utr12345abc  "), "UTR12345ABC");
    assert.equal(normalizePaymentRef("   "), null);
    assert.equal(normalizePaymentRef(null), null);
  });

  it("#20 produces distinct quotation numbers for different courses", () => {
    const q1 = buildUniqueQuotationNumber({
      learnerId: "learner-1",
      courses: [{ id: "c1", code: "TWO_WHEELER", name: "Two-Wheeler" }],
    });
    const q2 = buildUniqueQuotationNumber({
      learnerId: "learner-1",
      courses: [{ id: "c2", code: "CAR_LICENCE", name: "Car Licence" }],
    });
    assert.notEqual(q1, q2);
    assert.ok(q1.startsWith("QTN-"));
    assert.ok(q2.startsWith("QTN-"));
  });

  it("#13 signs and verifies single-use password reset token with hash fingerprint", () => {
    const token = signPasswordResetToken("u-1", "$2a$10$hashA");
    const payload = verifyPasswordResetToken(token);
    assert.equal(payload.sub, "u-1");
    assert.equal(payload.type, "password_reset");
    assert.ok(payload.fp);
  });

  it("#3 signs and verifies email verification token", () => {
    const token = signEmailVerifyToken("u-1", "USER@Example.com");
    const payload = verifyEmailVerifyToken(token);
    assert.equal(payload.sub, "u-1");
    assert.equal(payload.email, "user@example.com");
  });

  it("#11 strictly isolates invoices per enrollment when any linked invoice exists", () => {
    const invoices = [
      { id: "inv-a", enrollment_id: "enroll-a", total_amount: 5000, amount_paid: 5000, balance_due: 0 },
    ];
    // enroll-b has NO invoice of its own — must NOT inherit enroll-a's paid invoice!
    const totalsB = resolveInvoiceTotalsForEnrollment("enroll-b", invoices);
    assert.equal(totalsB.has_invoice, false);
    assert.equal(totalsB.amount_paid, 0);
    assert.equal(totalsB.total_amount, 0);
  });

  it("#12 flags overbooked_by when used lessons exceed unlocked count", () => {
    const res = computeLessonPaymentAccess({
      totalLessons: 20,
      usedLessons: 12,
      totalAmount: 10000,
      amountPaid: 5000, // unlocks 10
      balanceDue: 5000,
    });
    assert.equal(res.has_overbooking_alert, true);
    assert.equal(res.overbooked_by, 2);
    assert.equal(res.can_book, false);
  });

  it("#14 enforces minimum RTO age eligibility (16 scooter, 18 car)", () => {
    const now = new Date("2026-12-20T00:00:00Z");
    assert.equal(checkAgeEligibility("2011-05-01", "SCOOTER", now).eligible, false);
    assert.equal(checkAgeEligibility("2009-05-01", "SCOOTER", now).eligible, true);
    assert.equal(checkAgeEligibility("2009-05-01", "CAR", now).eligible, false);
    assert.equal(checkAgeEligibility("2007-05-01", "CAR", now).eligible, true);
    assert.equal(checkAgeEligibility(null, "CAR", now).missingDob, true);
  });

  it("#19 computes overdue days accurately for unpaid/partial invoices", () => {
    const now = new Date("2026-12-20T12:00:00Z");
    const past = computeOverdueStatus("2026-12-10", 5000, now);
    assert.equal(past.is_overdue, true);
    assert.ok(past.days_overdue >= 9);

    const paid = computeOverdueStatus("2026-12-10", 0, now);
    assert.equal(paid.is_overdue, false);

    const future = computeOverdueStatus("2026-12-30", 5000, now);
    assert.equal(future.is_overdue, false);
  });
});

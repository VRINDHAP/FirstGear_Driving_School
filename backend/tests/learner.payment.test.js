import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computeKycSummary,
  validateLearnerPaymentAmount,
} from "../src/modules/learner/learner.service.js";

describe("learner partial & full payment validation rules", () => {
  it("FULL mode charges exact remaining balance and marks PAID", () => {
    const res = validateLearnerPaymentAmount({
      totalAmount: 10030,
      amountPaid: 0,
      balanceDue: 10030,
      mode: "FULL",
    });
    assert.equal(res.amount, 10030);
    assert.equal(res.newAmountPaid, 10030);
    assert.equal(res.newBalanceDue, 0);
    assert.equal(res.newStatus, "PAID");
  });

  it("PARTIAL first payment requires at least 50% of total fee", () => {
    assert.throws(
      () =>
        validateLearnerPaymentAmount({
          totalAmount: 10000,
          amountPaid: 0,
          balanceDue: 10000,
          mode: "PARTIAL",
          requestedAmount: 4000,
        }),
      (err) => err.code === "BELOW_MIN_PARTIAL"
    );

    const ok = validateLearnerPaymentAmount({
      totalAmount: 10000,
      amountPaid: 0,
      balanceDue: 10000,
      mode: "PARTIAL",
      requestedAmount: 5000,
    });
    assert.equal(ok.amount, 5000);
    assert.equal(ok.newBalanceDue, 5000);
    assert.equal(ok.newStatus, "PARTIAL");
  });

  it("PARTIAL follow-up installment accepts >= Rs. 100 up to remaining balance", () => {
    assert.throws(
      () =>
        validateLearnerPaymentAmount({
          totalAmount: 10000,
          amountPaid: 5000,
          balanceDue: 5000,
          mode: "PARTIAL",
          requestedAmount: 50,
        }),
      (err) => err.code === "BELOW_MIN_PARTIAL"
    );

    const ok = validateLearnerPaymentAmount({
      totalAmount: 10000,
      amountPaid: 5000,
      balanceDue: 5000,
      mode: "PARTIAL",
      requestedAmount: 2000,
    });
    assert.equal(ok.newAmountPaid, 7000);
    assert.equal(ok.newBalanceDue, 3000);
    assert.equal(ok.newStatus, "PARTIAL");
  });

  it("PARTIAL paying exact remaining balance marks invoice PAID", () => {
    const ok = validateLearnerPaymentAmount({
      totalAmount: 10000,
      amountPaid: 5000,
      balanceDue: 5000,
      mode: "PARTIAL",
      requestedAmount: 5000,
    });
    assert.equal(ok.newBalanceDue, 0);
    assert.equal(ok.newStatus, "PAID");
  });

  it("rejects overpayment beyond balance due", () => {
    assert.throws(
      () =>
        validateLearnerPaymentAmount({
          totalAmount: 10000,
          amountPaid: 5000,
          balanceDue: 5000,
          mode: "PARTIAL",
          requestedAmount: 6000,
        }),
      (err) => err.code === "OVERPAYMENT"
    );
  });

  it("rejects payment against an already PAID invoice", () => {
    assert.throws(
      () =>
        validateLearnerPaymentAmount({
          totalAmount: 10000,
          amountPaid: 10000,
          balanceDue: 0,
          mode: "FULL",
        }),
      (err) => err.code === "ALREADY_PAID"
    );
  });

  it("allows paying a tiny remaining balance below Rs. 100", () => {
    const ok = validateLearnerPaymentAmount({
      totalAmount: 12030,
      amountPaid: 12000,
      balanceDue: 30,
      mode: "PARTIAL",
      requestedAmount: 30,
    });
    assert.equal(ok.amount, 30);
    assert.equal(ok.newBalanceDue, 0);
    assert.equal(ok.newStatus, "PAID");
  });
});

describe("learner KYC completeness state machine", () => {
  it("returns INCOMPLETE when any of the 4 items is missing", () => {
    const res = computeKycSummary({
      id_proof_url: "https://example.com/id.jpg",
      address_proof_url: null,
      photo_url: "https://example.com/photo.jpg",
      digital_signature_url: null,
      kyc_verified: false,
    });
    assert.equal(res.kyc_status, "INCOMPLETE");
    assert.equal(res.completed_count, 2);
    assert.equal(res.completion_percent, 50);
    assert.deepEqual(res.missing_items, ["Address Proof", "Digital Signature"]);
  });

  it("returns UNDER_REVIEW when all 4 items are present but not yet approved", () => {
    const res = computeKycSummary({
      id_proof_url: "id",
      address_proof_url: "addr",
      photo_url: "photo",
      digital_signature_url: "sig",
      kyc_verified: false,
    });
    assert.equal(res.kyc_status, "UNDER_REVIEW");
    assert.equal(res.completed_count, 4);
    assert.equal(res.completion_percent, 100);
  });

  it("returns VERIFIED once approved by Admin/Staff", () => {
    const res = computeKycSummary({
      id_proof_url: "id",
      address_proof_url: "addr",
      photo_url: "photo",
      digital_signature_url: "sig",
      kyc_verified: true,
    });
    assert.equal(res.kyc_status, "VERIFIED");
  });
});

// Sooraj (Learner Portal) — Supabase queries & business logic.
import { env } from "../../config/env.js";
import { supabase } from "../../config/supabase.js";
import { calculateGstInvoice, isLateCancellation } from "../../utils/businessRules.js";
import {
  CONSUMING_LESSON_STATUSES,
  checkAgeEligibility,
  computeLessonPaymentAccess,
  computeOverdueStatus,
  resolveInvoiceTotalsForEnrollment,
} from "../../utils/paymentAccess.js";
import {
  buildUniqueQuotationNumber,
  insertInvoiceWithRetry,
} from "../../utils/invoiceNumber.js";
import { assertUniquePaymentReference } from "../../utils/paymentValidation.js";
import { SHIFT_WINDOWS } from "../../utils/slotScheduler.js";
import { buildQuotationPdfBuffer } from "../../utils/quotationPdf.js";
import { AppError } from "../../utils/response.js";
import { wsManager } from "../../utils/websocket.js";

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function hasTimeOverlap(startA, endA, startB, endB) {
  return new Date(startA).getTime() < new Date(endB).getTime() &&
    new Date(startA).getTime() > new Date(startB).getTime()
    ? true
    : new Date(startA).getTime() < new Date(endB).getTime() &&
      new Date(endA).getTime() > new Date(startB).getTime();
}

async function requireLearner(user, columns = "id") {
  const { data: learner, error } = await supabase
    .from("learners")
    .select(columns)
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");
  return learner;
}

export async function getDashboardSummary(user) {
  const { data: learner, error } = await supabase
    .from("learners")
    .select("id, kyc_verified, address, pickup_address")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const [enrollmentsRes, invoicesRes, licenceRes, coursesRes, usedLessonsRes] = await Promise.all([
    supabase
      .from("enrollments")
      .select(`
        id, status, total_lessons, lessons_completed, lessons_remaining, extra_lessons_taken, start_date,
        course:courses (
          id, code, name, vehicle_kind, school_fee, govt_rto_fee,
          total_lessons, lesson_duration_mins, includes_pickup, includes_theory,
          simulator_sessions, includes_licence_support, description
        )
      `)
      .eq("learner_id", learner.id)
      .eq("status", "ACTIVE")
      .order("created_at", { ascending: true }),
    supabase
      .from("invoices")
      .select("id, invoice_number, enrollment_id, school_fee, cgst_amount, sgst_amount, govt_rto_fee, total_amount, amount_paid, balance_due, status, due_date")
      .eq("learner_id", learner.id)
      .order("created_at", { ascending: false }),
    supabase.from("licence_applications").select("stage").eq("learner_id", learner.id).limit(1).maybeSingle(),
    supabase
      .from("courses")
      .select("id, code, name, vehicle_kind, school_fee, govt_rto_fee, total_lessons, lesson_duration_mins, includes_pickup, includes_theory, simulator_sessions, includes_licence_support, description")
      .eq("is_active", true)
      .order("school_fee", { ascending: true }),
    supabase
      .from("lessons")
      .select("enrollment_id, status")
      .eq("learner_id", learner.id)
      .in("status", CONSUMING_LESSON_STATUSES),
  ]);

  const activeEnrollments = enrollmentsRes.data || [];
  const invoices = invoicesRes.data || [];
  const gstRate = Number(env.gstRatePercent || 18);
  const halfGst = gstRate / 2;

  const usedByEnrollment = new Map();
  for (const l of usedLessonsRes.data || []) {
    if (!l.enrollment_id) continue;
    usedByEnrollment.set(l.enrollment_id, (usedByEnrollment.get(l.enrollment_id) || 0) + 1);
  }

  const enrolledCourses = activeEnrollments.map((enr) => {
    const invTotals = resolveInvoiceTotalsForEnrollment(enr.id, invoices);
    const usedCount = Math.max(
      usedByEnrollment.get(enr.id) || 0,
      Number(enr.lessons_completed || 0)
    );
    const paymentAccess = computeLessonPaymentAccess({
      totalLessons: enr.total_lessons,
      usedLessons: usedCount,
      totalAmount: invTotals.total_amount,
      amountPaid: invTotals.amount_paid,
      balanceDue: invTotals.balance_due,
    });
    return {
      enrollment_id: enr.id,
      status: enr.status,
      total_lessons: enr.total_lessons,
      lessons_completed: enr.lessons_completed,
      lessons_remaining: enr.lessons_remaining,
      extra_lessons_taken: enr.extra_lessons_taken || 0,
      start_date: enr.start_date,
      payment_access: paymentAccess,
      course: enr.course
        ? {
            ...enr.course,
            school_fee: Number(enr.course.school_fee || 0),
            govt_rto_fee: Number(enr.course.govt_rto_fee || 0),
          }
        : null,
    };
  });

  const allowedVehicleKinds = Array.from(
    new Set(
      enrolledCourses
        .map((e) => e.course?.vehicle_kind)
        .filter((k) => k === "CAR" || k === "SCOOTER")
    )
  );

  // Aggregate totals across active enrollments (legacy single-course fields remain populated)
  const totalLessons = enrolledCourses.reduce((s, e) => s + Number(e.total_lessons || 0), 0);
  const lessonsCompleted = enrolledCourses.reduce((s, e) => s + Number(e.lessons_completed || 0), 0);
  const lessonsRemaining = enrolledCourses.reduce((s, e) => s + Number(e.lessons_remaining || 0), 0);

  // Payment summary: use actual invoices if present, else estimate from enrolled courses
  let schoolFee = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let govtRtoFee = 0;
  let totalAmount = 0;
  let amountPaid = 0;
  let balanceDue = 0;
  let hasInvoice = false;

  if (invoices.length > 0) {
    hasInvoice = true;
    for (const inv of invoices) {
      schoolFee += Number(inv.school_fee || 0);
      cgstAmount += Number(inv.cgst_amount || 0);
      sgstAmount += Number(inv.sgst_amount || 0);
      govtRtoFee += Number(inv.govt_rto_fee || 0);
      totalAmount += Number(inv.total_amount || 0);
      amountPaid += Number(inv.amount_paid || 0);
      balanceDue += Number(inv.balance_due || 0);
    }
  } else if (enrolledCourses.length > 0) {
    for (const enr of enrolledCourses) {
      if (!enr.course) continue;
      const sf = Number(enr.course.school_fee || 0);
      const rf = Number(enr.course.govt_rto_fee || 0);
      const cg = Number(((sf * halfGst) / 100).toFixed(2));
      const sg = Number(((sf * halfGst) / 100).toFixed(2));
      schoolFee += sf;
      cgstAmount += cg;
      sgstAmount += sg;
      govtRtoFee += rf;
      totalAmount += sf + cg + sg + rf;
    }
    balanceDue = totalAmount;
  }

  schoolFee = Number(schoolFee.toFixed(2));
  cgstAmount = Number(cgstAmount.toFixed(2));
  sgstAmount = Number(sgstAmount.toFixed(2));
  govtRtoFee = Number(govtRtoFee.toFixed(2));
  totalAmount = Number(totalAmount.toFixed(2));
  amountPaid = Number(amountPaid.toFixed(2));
  balanceDue = Math.max(0, Number(balanceDue.toFixed(2)));

  const paidPercent =
    totalAmount > 0 ? Math.min(100, Math.round((amountPaid / totalAmount) * 100)) : 0;

  let paymentStatus = "NO_COURSE";
  let lessonAccessStatus = "NO_COURSE";
  if (totalAmount > 0) {
    if (balanceDue <= 0.01) {
      paymentStatus = "PAID";
      lessonAccessStatus = "FULL_ACCESS";
    } else if (amountPaid > 0) {
      paymentStatus = "PARTIAL";
      lessonAccessStatus = "ACTIVE_PARTIAL";
    } else {
      paymentStatus = "UNPAID";
      lessonAccessStatus = "PAYMENT_REQUIRED";
    }
  }

  const minPartialAmount =
    balanceDue > 0 ? Number(Math.min(balanceDue, totalAmount * 0.5).toFixed(2)) : 0;

  const overdue = computeOverdueStatus(invoices[0]?.due_date || null, balanceDue);

  return {
    total_lessons: totalLessons,
    lessons_completed: lessonsCompleted,
    lessons_remaining: lessonsRemaining,
    kyc_verified: Boolean(learner.kyc_verified),
    balance_due_inr: balanceDue,
    licence_stage: licenceRes.data?.stage || null,
    address: learner.address,
    pickup_address: learner.pickup_address,
    enrolled_courses: enrolledCourses,
    allowed_vehicle_kinds: allowedVehicleKinds,
    has_multiple_courses: enrolledCourses.length > 1,
    available_courses: (coursesRes.data || []).map((c) => ({
      ...c,
      school_fee: Number(c.school_fee || 0),
      govt_rto_fee: Number(c.govt_rto_fee || 0),
    })),
    payment_summary: {
      has_invoice: hasInvoice,
      latest_invoice_id: invoices[0]?.id || null,
      latest_invoice_number: invoices[0]?.invoice_number || null,
      due_date: invoices[0]?.due_date || null,
      is_overdue: overdue.is_overdue,
      days_overdue: overdue.days_overdue,
      school_fee: schoolFee,
      cgst_amount: cgstAmount,
      sgst_amount: sgstAmount,
      govt_rto_fee: govtRtoFee,
      gst_rate_percent: gstRate,
      total_amount: totalAmount,
      amount_paid: amountPaid,
      balance_due: balanceDue,
      paid_percent: paidPercent,
      min_partial_amount: minPartialAmount,
      payment_status: paymentStatus,
      lesson_access_status: lessonAccessStatus,
    },
  };
}

/**
 * Generates an A4 Course Fee Quotation PDF for either:
 *  - a specific course (`courseId` query param), OR
 *  - all of the learner's currently enrolled active courses (combined quote).
 */
export async function getLearnerQuotationPdf(user, courseId = null) {
  const { data: learner, error } = await supabase
    .from("learners")
    .select("id, address, pickup_address")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  let courses = [];
  let amountPaid = 0;

  if (courseId) {
    const { data: course, error: cErr } = await supabase
      .from("courses")
      .select(
        "id, code, name, vehicle_kind, school_fee, govt_rto_fee, total_lessons, lesson_duration_mins, includes_pickup, includes_theory, simulator_sessions, includes_licence_support"
      )
      .eq("id", courseId)
      .maybeSingle();

    if (cErr) throw new AppError(500, cErr.message, "DB_ERROR");
    if (!course) throw new AppError(404, "Course not found.", "NOT_FOUND");
    courses = [course];
  } else {
    const [enrollRes, invRes] = await Promise.all([
      supabase
        .from("enrollments")
        .select(`
          course:courses (
            id, code, name, vehicle_kind, school_fee, govt_rto_fee,
            total_lessons, lesson_duration_mins, includes_pickup, includes_theory,
            simulator_sessions, includes_licence_support
          )
        `)
        .eq("learner_id", learner.id)
        .eq("status", "ACTIVE"),
      supabase.from("invoices").select("amount_paid").eq("learner_id", learner.id),
    ]);

    if (enrollRes.error) throw new AppError(500, enrollRes.error.message, "DB_ERROR");
    courses = (enrollRes.data || []).map((r) => r.course).filter(Boolean);
    amountPaid = (invRes.data || []).reduce((s, r) => s + Number(r.amount_paid || 0), 0);

    if (courses.length === 0) {
      throw new AppError(
        400,
        "No active course selected yet. Choose a course to download its quotation.",
        "NO_COURSE"
      );
    }
  }

  const quoteNo = buildUniqueQuotationNumber({ learnerId: learner.id, courses });

  const buffer = await buildQuotationPdfBuffer({
    learnerUser: user,
    address: learner.address || learner.pickup_address || "Pune, Maharashtra",
    courses,
    gstRatePct: Number(env.gstRatePercent || 18),
    amountPaid,
    quotationNo: quoteNo,
  });

  return {
    buffer,
    filename: `firstgear-quotation-${quoteNo}.pdf`,
  };
}

/**
 * Pure payment amount validator for learner partial/full payments.
 *  - FULL mode always charges exact remaining balance_due (server-authoritative).
 *  - PARTIAL mode:
 *      * First payment (amountPaid === 0): minimum 50% of total_amount (or full balance if smaller).
 *      * Follow-up installment (amountPaid > 0): minimum Rs. 100 (or full balance if smaller).
 *      * Never allows overpayment beyond remaining balance_due.
 */
export function validateLearnerPaymentAmount({
  totalAmount,
  amountPaid,
  balanceDue,
  mode = "FULL",
  requestedAmount,
}) {
  const total = Number(Number(totalAmount || 0).toFixed(2));
  const paid = Number(Number(amountPaid || 0).toFixed(2));
  const balance = Number(Math.max(0, Number(balanceDue || 0)).toFixed(2));

  if (balance <= 0.01) {
    throw new AppError(409, "This invoice is already paid in full.", "ALREADY_PAID");
  }

  if (mode === "FULL") {
    return {
      amount: balance,
      newAmountPaid: Number((paid + balance).toFixed(2)),
      newBalanceDue: 0,
      newStatus: "PAID",
    };
  }

  const amt = Number(Number(requestedAmount || 0).toFixed(2));
  if (!Number.isFinite(amt) || amt <= 0) {
    throw new AppError(400, "Enter a valid payment amount greater than Rs. 0.", "INVALID_AMOUNT");
  }

  if (amt > balance + 0.01) {
    throw new AppError(
      400,
      `Payment amount cannot exceed your remaining balance of Rs. ${balance.toFixed(2)}.`,
      "OVERPAYMENT"
    );
  }

  const minPartial =
    paid <= 0.01
      ? Number(Math.min(balance, total * 0.5).toFixed(2))
      : Number(Math.min(balance, 100).toFixed(2));

  if (amt + 0.01 < minPartial) {
    const rule =
      paid <= 0.01
        ? `Minimum first partial payment is 50% of the total course fee (Rs. ${minPartial.toFixed(2)}).`
        : `Minimum follow-up installment is Rs. ${minPartial.toFixed(2)}.`;
    throw new AppError(400, rule, "BELOW_MIN_PARTIAL");
  }

  const clampedAmt = Math.min(amt, balance);
  const newAmountPaid = Number((paid + clampedAmt).toFixed(2));
  const newBalanceDue = Math.max(0, Number((total - newAmountPaid).toFixed(2)));
  const newStatus = newBalanceDue <= 0.01 ? "PAID" : "PARTIAL";

  return {
    amount: clampedAmt,
    newAmountPaid,
    newBalanceDue: newStatus === "PAID" ? 0 : newBalanceDue,
    newStatus,
  };
}

async function generateUniqueInvoiceNumber() {
  const year = new Date().getUTCFullYear();
  const { count } = await supabase.from("invoices").select("id", { count: "exact", head: true });
  const base = (count || 0) + 1;
  const candidate = `FG-${year}-${String(base).padStart(4, "0")}`;
  const { data: existing } = await supabase
    .from("invoices")
    .select("id")
    .eq("invoice_number", candidate)
    .maybeSingle();
  if (!existing) return candidate;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `FG-${year}-${String(base).padStart(4, "0")}-${rand}`;
}

/**
 * Self-enrolls a learner in a selected course and immediately generates a GST Tax Invoice.
 * Supports enrolling in multiple distinct courses (e.g. Two-Wheeler AND Car).
 */
export async function enrollLearnerInCourse(user, courseId) {
  if (!courseId) {
    throw new AppError(400, "Please select a course.", "VALIDATION_ERROR");
  }

  const learner = await requireLearner(user, "id, user_id, parent_user_id");

  const { data: course, error: courseErr } = await supabase
    .from("courses")
    .select(
      "id, code, name, vehicle_kind, school_fee, govt_rto_fee, total_lessons, lesson_duration_mins, includes_licence_support, is_active"
    )
    .eq("id", courseId)
    .maybeSingle();

  if (courseErr) throw new AppError(500, courseErr.message, "DB_ERROR");
  if (!course || !course.is_active) {
    throw new AppError(404, "Selected course was not found or is inactive.", "COURSE_NOT_FOUND");
  }

  // Block duplicate active enrollment in the same course.
  const { data: existingEnroll, error: exErr } = await supabase
    .from("enrollments")
    .select("id")
    .eq("learner_id", learner.id)
    .eq("course_id", course.id)
    .eq("status", "ACTIVE")
    .maybeSingle();

  if (exErr) throw new AppError(500, exErr.message, "DB_ERROR");
  if (existingEnroll) {
    throw new AppError(409, `You are already enrolled in ${course.name}.`, "ALREADY_ENROLLED");
  }

  const istToday = new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
  const dueDate = new Date(Date.now() + IST_OFFSET_MS + 15 * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const { data: enrollment, error: enrollErr } = await supabase
    .from("enrollments")
    .insert({
      learner_id: learner.id,
      course_id: course.id,
      status: "ACTIVE",
      total_lessons: course.total_lessons,
      lessons_completed: 0,
      lessons_remaining: course.total_lessons,
      extra_lessons_taken: 0,
      start_date: istToday,
    })
    .select("id, course_id, status, total_lessons, lessons_completed, lessons_remaining, start_date")
    .single();

  if (enrollErr) throw new AppError(500, enrollErr.message, "DB_ERROR");

  // Auto-generate matching GST Tax Invoice with collision retry (#16); roll back enrollment on failure.
  const gst = calculateGstInvoice(course.school_fee, course.govt_rto_fee ?? 0);
  let invoice;
  try {
    invoice = await insertInvoiceWithRetry(
      (invoiceNumber) => ({
        invoice_number: invoiceNumber,
        learner_id: learner.id,
        enrollment_id: enrollment.id,
        school_fee: gst.school_fee,
        cgst_amount: gst.cgst_amount,
        sgst_amount: gst.sgst_amount,
        govt_rto_fee: gst.govt_rto_fee,
        total_amount: gst.total_amount,
        amount_paid: 0,
        balance_due: gst.total_amount,
        status: "UNPAID",
        due_date: dueDate,
      }),
      "id, invoice_number, school_fee, cgst_amount, sgst_amount, govt_rto_fee, total_amount, amount_paid, balance_due, status, due_date"
    );
  } catch (err) {
    await supabase.from("enrollments").delete().eq("id", enrollment.id);
    throw err;
  }

  // Non-blocking: create licence pipeline row if course includes licence support and none exists.
  if (course.includes_licence_support) {
    const { data: existingLic } = await supabase
      .from("licence_applications")
      .select("id")
      .eq("learner_id", learner.id)
      .limit(1)
      .maybeSingle();

    if (!existingLic) {
      await supabase.from("licence_applications").insert({
        learner_id: learner.id,
        enrollment_id: enrollment.id,
        stage: "DOCUMENTS_PENDING",
        rto_office: "Pune RTO (MH-12)",
      });
    }
  }

  wsManager.broadcastEvent(
    "enrollment.created",
    {
      enrollment_id: enrollment.id,
      learner_id: learner.id,
      course_id: course.id,
      course_name: course.name,
      invoice_id: invoice.id,
    },
    { targetRoles: ["ADMIN", "STAFF", "PARENT"], userIds: [user.id] }
  );

  return {
    enrollment: { ...enrollment, course },
    invoice,
  };
}

/**
 * Records a learner's own partial or full payment against their invoice using
 * optimistic locking and rollback safety so balances, status, and revenue stay exact.
 */
export async function payLearnerInvoice(
  user,
  { invoice_id, mode = "FULL", amount, method = "UPI", reference_no = "" }
) {
  if (!["UPI", "CARD", "CASH"].includes(method)) {
    throw new AppError(400, "Invalid payment method.", "VALIDATION_ERROR");
  }
  if (!["PARTIAL", "FULL"].includes(mode)) {
    throw new AppError(400, "Payment mode must be PARTIAL or FULL.", "VALIDATION_ERROR");
  }

  const learner = await requireLearner(user, "id, user_id, parent_user_id");

  // Resolve target invoice (either specified invoice_id or latest unpaid/partial invoice)
  let query = supabase
    .from("invoices")
    .select(
      "id, invoice_number, learner_id, total_amount, amount_paid, balance_due, status"
    )
    .eq("learner_id", learner.id);

  if (invoice_id) {
    query = query.eq("id", invoice_id);
  } else {
    query = query.in("status", ["UNPAID", "PARTIAL"]).order("created_at", { ascending: false }).limit(1);
  }

  const { data: invoice, error: invErr } = await query.maybeSingle();
  if (invErr) throw new AppError(500, invErr.message, "DB_ERROR");
  if (!invoice) {
    throw new AppError(404, "No pending invoice found to pay.", "INVOICE_NOT_FOUND");
  }

  const calc = validateLearnerPaymentAmount({
    totalAmount: invoice.total_amount,
    amountPaid: invoice.amount_paid,
    balanceDue: invoice.balance_due,
    mode,
    requestedAmount: amount,
  });

  // #2: Reject duplicate UTR / reference numbers across all payments.
  const cleanRef = reference_no
    ? await assertUniquePaymentReference(reference_no)
    : `FG-${method}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

  const { data: payment, error: payErr } = await supabase
    .from("payments")
    .insert({
      invoice_id: invoice.id,
      amount: calc.amount,
      method,
      reference_no: cleanRef,
      received_by_user_id: user.id,
      paid_at: new Date().toISOString(),
    })
    .select("id, invoice_id, amount, method, reference_no, paid_at")
    .single();

  if (payErr) {
    if (payErr.code === "23505") {
      throw new AppError(
        409,
        "That payment reference / UTR number is already recorded.",
        "DUPLICATE_PAYMENT_REF"
      );
    }
    throw new AppError(500, payErr.message, "DB_ERROR");
  }

  // Optimistic lock on previous amount_paid so double-clicks cannot double-apply.
  const { data: updatedInvoice, error: updErr } = await supabase
    .from("invoices")
    .update({
      amount_paid: calc.newAmountPaid,
      balance_due: calc.newBalanceDue,
      status: calc.newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", invoice.id)
    .eq("amount_paid", invoice.amount_paid)
    .select(
      "id, invoice_number, total_amount, amount_paid, balance_due, status"
    )
    .maybeSingle();

  if (updErr || !updatedInvoice) {
    await supabase.from("payments").delete().eq("id", payment.id);
    throw new AppError(
      409,
      "Payment could not be applied because the invoice was just updated. Please refresh and try again.",
      "PAYMENT_CONFLICT"
    );
  }

  // Non-blocking notifications for learner & linked parent.
  const notifyUsers = [user.id, learner.parent_user_id].filter(Boolean);
  if (notifyUsers.length > 0) {
    const title = calc.newStatus === "PAID" ? "Invoice Paid in Full" : "Partial Payment Received";
    const message =
      calc.newStatus === "PAID"
        ? `Received Rs. ${calc.amount.toFixed(2)} via ${method} for ${invoice.invoice_number}. Your account is settled.`
        : `Received Rs. ${calc.amount.toFixed(2)} via ${method} for ${invoice.invoice_number}. Balance due: Rs. ${calc.newBalanceDue.toFixed(2)}.`;
    await supabase.from("notifications").insert(
      notifyUsers.map((uid) => ({
        user_id: uid,
        title,
        message,
        category: "PAYMENT",
      }))
    );
  }

  wsManager.broadcastEvent(
    "payment.recorded",
    {
      invoice_id: updatedInvoice.id,
      invoice_number: updatedInvoice.invoice_number,
      payment_id: payment.id,
      amount: payment.amount,
      status: updatedInvoice.status,
      balance_due: updatedInvoice.balance_due,
    },
    {
      targetRoles: ["ADMIN", "STAFF", "PARENT"],
      userIds: notifyUsers,
    }
  );

  return {
    payment,
    invoice: updatedInvoice,
  };
}

/**
 * Pure KYC completeness & state calculator.
 * States:
 *   - VERIFIED:     kyc_verified === true (approved by Admin/Staff)
 *   - UNDER_REVIEW: all 4 required items uploaded/signed, awaiting verification
 *   - INCOMPLETE:   1 or more required items missing
 */
export function computeKycSummary(learner = {}) {
  const checklist = [
    { key: "id_proof_url", label: "ID Proof", done: Boolean(learner.id_proof_url) },
    { key: "address_proof_url", label: "Address Proof", done: Boolean(learner.address_proof_url) },
    { key: "photo_url", label: "Passport Photo", done: Boolean(learner.photo_url) },
    { key: "digital_signature_url", label: "Digital Signature", done: Boolean(learner.digital_signature_url) },
  ];
  const completedCount = checklist.filter((item) => item.done).length;
  const totalRequired = checklist.length;
  const missingItems = checklist.filter((item) => !item.done).map((item) => item.label);

  let kycStatus = "INCOMPLETE";
  if (learner.kyc_verified) {
    kycStatus = "VERIFIED";
  } else if (completedCount === totalRequired) {
    kycStatus = "UNDER_REVIEW";
  }

  return {
    kyc_status: kycStatus,
    completed_count: completedCount,
    total_required: totalRequired,
    completion_percent: Math.round((completedCount / totalRequired) * 100),
    missing_items: missingItems,
    checklist,
  };
}

export async function getLearnerProfile(user) {
  const [learnerRes, userRes] = await Promise.all([
    supabase
      .from("learners")
      .select(
        `
        date_of_birth,
        address,
        pickup_address,
        needs_pickup,
        prefers_female_instructor,
        has_existing_ll,
        id_proof_url,
        address_proof_url,
        photo_url,
        digital_signature_url,
        enrollment_signed_at,
        kyc_verified
        `
      )
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("users")
      .select("gender")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  if (learnerRes.error) throw new AppError(500, learnerRes.error.message, "DB_ERROR");
  if (userRes.error) throw new AppError(500, userRes.error.message, "DB_ERROR");
  if (!learnerRes.data) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  return {
    full_name: user.full_name,
    email: user.email,
    phone: user.phone,
    ...learnerRes.data,
    gender: userRes.data?.gender || null,
    kyc_summary: computeKycSummary(learnerRes.data),
  };
}

export async function updateLearnerProfile(user, payload) {
  const learnerFields = [
    "date_of_birth",
    "address",
    "pickup_address",
    "needs_pickup",
    "prefers_female_instructor",
    "has_existing_ll",
  ];

  const learnerUpdates = {};
  for (const field of learnerFields) {
    if (payload[field] !== undefined) {
      learnerUpdates[field] = payload[field];
    }
  }

  // Validate date_of_birth if provided (never allow future or invalid dates).
  if (learnerUpdates.date_of_birth !== undefined && learnerUpdates.date_of_birth !== null) {
    const rawDob = String(learnerUpdates.date_of_birth).trim();
    if (rawDob === "") {
      learnerUpdates.date_of_birth = null;
    } else if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDob)) {
      throw new AppError(400, "Date of birth must be in YYYY-MM-DD format.", "VALIDATION_ERROR");
    } else {
      const dob = new Date(`${rawDob}T00:00:00Z`);
      if (Number.isNaN(dob.getTime()) || dob.getTime() >= Date.now()) {
        throw new AppError(400, "Date of birth must be a valid past date.", "VALIDATION_ERROR");
      }
      const age = (Date.now() - dob.getTime()) / (365.25 * 86_400_000);
      if (age > 100) {
        throw new AppError(400, "Please enter a valid date of birth.", "VALIDATION_ERROR");
      }
      learnerUpdates.date_of_birth = rawDob;
    }
  }

  const hasGenderUpdate = payload.gender !== undefined;

  if (Object.keys(learnerUpdates).length === 0 && !hasGenderUpdate) {
    throw new AppError(400, "No valid fields provided to update", "BAD_REQUEST");
  }

  if (Object.keys(learnerUpdates).length > 0) {
    const { error } = await supabase
      .from("learners")
      .update(learnerUpdates)
      .eq("user_id", user.id);

    if (error) throw new AppError(500, error.message, "DB_ERROR");
  }

  if (hasGenderUpdate) {
    const { error } = await supabase
      .from("users")
      .update({ gender: payload.gender })
      .eq("id", user.id);

    if (error) throw new AppError(500, error.message, "DB_ERROR");
  }

  return getLearnerProfile(user);
}

export async function getLearnerLessons(user) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: lessons, error } = await supabase
    .from("lessons")
    .select(
      `
      id,
      lesson_kind,
      status,
      start_time,
      end_time,
      duration_mins,
      pickup_required,
      pickup_address,
      is_extra_lesson,
      extra_fee_charged,
      cancelled_at,
      cancellation_reason,
      vehicles ( id, code, model_name, registration_no, vehicle_kind ),
      instructors ( id, shift, users ( full_name, phone, gender ) )
      `
    )
    .eq("learner_id", learner.id)
    .order("start_time", { ascending: true });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return lessons || [];
}

export async function getLearnerProgress(user) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: progressLogs, error } = await supabase
    .from("lesson_progress")
    .select(
      `
      id,
      lesson_id,
      steering_score,
      clutch_control_score,
      gear_shifting_score,
      reverse_parking_score,
      hill_start_score,
      traffic_rules_score,
      overall_rating,
      skills_practised,
      instructor_notes,
      next_lesson_focus,
      created_at,
      lessons ( start_time, end_time, lesson_kind ),
      instructors ( id, users ( full_name ) )
      `
    )
    .eq("learner_id", learner.id)
    .order("created_at", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return progressLogs || [];
}

export async function getLearnerPayments(user) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: invoices, error } = await supabase
    .from("invoices")
    .select(
      `
      id,
      invoice_number,
      school_fee,
      cgst_amount,
      sgst_amount,
      govt_rto_fee,
      total_amount,
      amount_paid,
      balance_due,
      status,
      due_date,
      created_at,
      payments ( id, amount, method, reference_no, paid_at )
      `
    )
    .eq("learner_id", learner.id)
    .order("created_at", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return invoices || [];
}

export async function getLearnerInvoiceById(user, invoiceId) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: invoice, error } = await supabase
    .from("invoices")
    .select(
      `
      id,
      invoice_number,
      school_fee,
      cgst_amount,
      sgst_amount,
      govt_rto_fee,
      total_amount,
      amount_paid,
      balance_due,
      status,
      due_date,
      created_at,
      payments ( id, amount, method, reference_no, paid_at )
      `
    )
    .eq("id", invoiceId)
    .eq("learner_id", learner.id)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (!invoice) throw new AppError(404, "Invoice not found", "NOT_FOUND");

  return invoice;
}

export async function getLearnerLicence(user) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: licence, error } = await supabase
    .from("licence_applications")
    .select(
      `
      id,
      stage,
      rto_office,
      ll_application_no,
      ll_number,
      ll_issue_date,
      dl_eligible_date,
      ll_expiry_date,
      dl_test_date,
      dl_number,
      attempt_count,
      review_rating,
      review_text,
      next_course_offered,
      notes,
      updated_at,
      vehicles:test_vehicle_id ( id, code, model_name, registration_no )
      `
    )
    .eq("learner_id", learner.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return licence || null;
}

export async function submitLicenceReview(user, { review_rating, review_text }) {
  const rating = Number(review_rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AppError(400, "review_rating must be an integer between 1 and 5", "BAD_REQUEST");
  }

  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: licence, error: findError } = await supabase
    .from("licence_applications")
    .select("id, stage")
    .eq("learner_id", learner.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (findError) throw new AppError(500, findError.message, "DB_ERROR");
  if (!licence) throw new AppError(404, "Licence application not found", "NOT_FOUND");
  if (licence.stage !== "DL_PASSED") {
    throw new AppError(400, "Reviews can only be submitted after passing the DL test", "BAD_REQUEST");
  }

  const { error: updateError } = await supabase
    .from("licence_applications")
    .update({
      review_rating: rating,
      review_text: review_text ?? null,
    })
    .eq("id", licence.id);

  if (updateError) throw new AppError(500, updateError.message, "DB_ERROR");

  return getLearnerLicence(user);
}

export async function getQuizQuestions(category) {
  let query = supabase
    .from("road_sign_questions")
    .select(
      "id, category, question_text, image_url, option_a, option_b, option_c, option_d"
    )
    .eq("is_active", true);

  if (category) {
    query = query.eq("category", category.toUpperCase());
  }

  const { data: questions, error } = await query;
  if (error) throw new AppError(500, error.message, "DB_ERROR");

  return questions || [];
}

export async function submitQuizAttempt(user, { answers, duration_seconds = 0 }) {
  if (!Array.isArray(answers) || answers.length === 0) {
    throw new AppError(400, "answers must be a non-empty array", "BAD_REQUEST");
  }

  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const questionIds = answers.map((a) => a.question_id).filter(Boolean);
  const { data: questions, error: qError } = await supabase
    .from("road_sign_questions")
    .select("id, correct_option, explanation")
    .in("id", questionIds);

  if (qError) throw new AppError(500, qError.message, "DB_ERROR");

  const questionMap = new Map((questions || []).map((q) => [q.id, q]));

  let correctAnswers = 0;
  const feedback = answers.map((a) => {
    const q = questionMap.get(a.question_id);
    const selected = String(a.selected_option || "").toUpperCase();
    const isCorrect = Boolean(q && selected === q.correct_option);
    if (isCorrect) correctAnswers += 1;

    return {
      question_id: a.question_id,
      selected_option: selected,
      correct_option: q?.correct_option || null,
      is_correct: isCorrect,
      explanation: q?.explanation || null,
    };
  });

  const totalQuestions = answers.length;
  const scorePercent = Number(((correctAnswers / totalQuestions) * 100).toFixed(2));
  const passed = scorePercent >= 80;

  const { data: attempt, error: saveError } = await supabase
    .from("quiz_attempts")
    .insert({
      learner_id: learner.id,
      total_questions: totalQuestions,
      correct_answers: correctAnswers,
      score_percent: scorePercent,
      passed,
      duration_seconds: Math.max(0, Number(duration_seconds) || 0),
    })
    .select()
    .single();

  if (saveError) throw new AppError(500, saveError.message, "DB_ERROR");

  return {
    attempt,
    feedback,
  };
}

export async function getQuizAttempts(user) {
  const { data: learner, error: learnerError } = await supabase
    .from("learners")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (learnerError) throw new AppError(500, learnerError.message, "DB_ERROR");
  if (!learner) throw new AppError(404, "Learner profile not found", "NOT_FOUND");

  const { data: attempts, error } = await supabase
    .from("quiz_attempts")
    .select(
      "id, total_questions, correct_answers, score_percent, passed, duration_seconds, attempted_at"
    )
    .eq("learner_id", learner.id)
    .order("attempted_at", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  const list = attempts || [];
  const recentThree = list.slice(0, 3);
  const avgRecent =
    recentThree.length > 0
      ? recentThree.reduce((s, a) => s + Number(a.score_percent || 0), 0) / recentThree.length
      : 0;
  const isTestReady = recentThree.length > 0 && avgRecent >= 80;

  return {
    attempts: list,
    is_test_ready: isTestReady,
  };
}

const ALLOWED_KYC_FIELDS = new Set(["id_proof_url", "address_proof_url", "photo_url"]);
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

function extForMime(mime) {
  if (mime === "image/png") return "png";
  if (mime === "image/webp") return "webp";
  if (mime === "application/pdf") return "pdf";
  return "jpg";
}

async function notifyOfficeIfKycReady(user, learnerId) {
  const { data: fresh } = await supabase
    .from("learners")
    .select("id_proof_url, address_proof_url, photo_url, digital_signature_url, kyc_verified")
    .eq("id", learnerId)
    .maybeSingle();

  if (!fresh || fresh.kyc_verified) return;
  const summary = computeKycSummary(fresh);
  if (summary.kyc_status !== "UNDER_REVIEW") return;

  const { data: reviewers } = await supabase
    .from("users")
    .select("id")
    .in("role", ["ADMIN", "STAFF"])
    .eq("is_active", true);

  if (!reviewers || reviewers.length === 0) return;
  await supabase.from("notifications").insert(
    reviewers.map((r) => ({
      user_id: r.id,
      title: "KYC Ready for Review",
      message: `${user.full_name} (${user.email}) uploaded all 4 KYC items and is awaiting verification.`,
      category: "GENERAL",
    }))
  );
}

/**
 * Handles binary KYC document uploads via Multer into Supabase Storage (with safe
 * base64 fallback for small files if the bucket isn't provisioned yet).
 * Replacing a document resets `kyc_verified = false` for security re-review.
 */
export async function uploadLearnerDocumentFile(user, { docType, file }) {
  if (!ALLOWED_KYC_FIELDS.has(docType)) {
    throw new AppError(400, "Invalid KYC document type.", "VALIDATION_ERROR");
  }
  if (!file || !file.buffer) {
    throw new AppError(400, "Please attach a file to upload.", "VALIDATION_ERROR");
  }
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    throw new AppError(400, "Only JPG, PNG, WebP images or PDF files are allowed.", "INVALID_FILE_TYPE");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new AppError(400, "File must be 5 MB or smaller.", "FILE_TOO_LARGE");
  }

  const learner = await requireLearner(user, "id, kyc_verified");
  const ext = extForMime(file.mimetype);
  const path = `learners/${learner.id}/${docType.replace("_url", "")}-${Date.now()}.${ext}`;

  let storedUrl = null;
  const { error: uploadErr } = await supabase.storage
    .from(env.supabaseStorageBucket)
    .upload(path, file.buffer, {
      contentType: file.mimetype,
      upsert: true,
    });

  if (!uploadErr) {
    const { data: pub } = supabase.storage
      .from(env.supabaseStorageBucket)
      .getPublicUrl(path);
    storedUrl = pub?.publicUrl || path;
  } else {
    // Graceful fallback when Supabase Storage bucket isn't created yet
    if (file.size > 1.5 * 1024 * 1024) {
      throw new AppError(
        502,
        "Storage bucket is unavailable for large files. Please upload an image under 1.5 MB or configure Supabase Storage.",
        "STORAGE_ERROR"
      );
    }
    storedUrl = `data:${file.mimetype};base64,${file.buffer.toString("base64")}`;
  }

  const { error: updErr } = await supabase
    .from("learners")
    .update({
      [docType]: storedUrl,
      kyc_verified: false, // Security: any replaced document must be re-verified
      updated_at: new Date().toISOString(),
    })
    .eq("id", learner.id);

  if (updErr) throw new AppError(500, updErr.message, "DB_ERROR");

  await notifyOfficeIfKycReady(user, learner.id);
  return getLearnerProfile(user);
}

export async function saveLearnerDocuments(user, payload) {
  const learner = await requireLearner(user, "id, kyc_verified");
  const allowedFields = ["id_proof_url", "address_proof_url", "photo_url"];
  const updates = {};

  for (const field of allowedFields) {
    if (payload[field] !== undefined) {
      updates[field] = payload[field] === "" ? null : payload[field];
    }
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(
      400,
      "Provide at least one document URL (id_proof_url, address_proof_url, photo_url)",
      "BAD_REQUEST"
    );
  }

  // Replacing or removing any document resets verification status for security.
  updates.kyc_verified = false;
  updates.updated_at = new Date().toISOString();

  const { error } = await supabase
    .from("learners")
    .update(updates)
    .eq("id", learner.id);

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  await notifyOfficeIfKycReady(user, learner.id);
  return getLearnerProfile(user);
}

export async function saveLearnerSignature(user, { digital_signature_url }) {
  if (!digital_signature_url || typeof digital_signature_url !== "string") {
    throw new AppError(400, "digital_signature_url is required", "BAD_REQUEST");
  }
  if (!/^data:image\/(png|jpeg|webp);base64,/i.test(digital_signature_url) && !/^https?:\/\//i.test(digital_signature_url)) {
    throw new AppError(400, "Invalid signature format.", "VALIDATION_ERROR");
  }

  const learner = await requireLearner(user, "id");
  const { error } = await supabase
    .from("learners")
    .update({
      digital_signature_url,
      enrollment_signed_at: new Date().toISOString(),
      kyc_verified: false, // Re-verify KYC if signature changes
      updated_at: new Date().toISOString(),
    })
    .eq("id", learner.id);

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  await notifyOfficeIfKycReady(user, learner.id);
  return getLearnerProfile(user);
}

export async function getAvailableSlots({ date, vehicle_type, female_only }) {
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new AppError(400, "date must be in YYYY-MM-DD format", "BAD_REQUEST");
  }

  const vehicleKind = String(vehicle_type || "").toUpperCase();
  if (vehicleKind !== "CAR" && vehicleKind !== "SCOOTER") {
    throw new AppError(400, "vehicle_type must be CAR or SCOOTER", "BAD_REQUEST");
  }

  const femaleOnly = String(female_only).toLowerCase() === "true";
  const durationMins = vehicleKind === "CAR" ? 45 : 30;
  const durationMs = durationMins * 60 * 1000;

  // Working hours: 06:00 to 20:00 IST (UTC+05:30)
  const [year, month, day] = date.split("-").map(Number);
  const windowStartMs = Date.UTC(year, month - 1, day, 6, 0, 0) - IST_OFFSET_MS;
  const windowEndMs = Date.UTC(year, month - 1, day, 20, 0, 0) - IST_OFFSET_MS;
  const windowStartIso = new Date(windowStartMs).toISOString();
  const windowEndIso = new Date(windowEndMs).toISOString();

  const instructorCol = vehicleKind === "CAR" ? "can_teach_car" : "can_teach_scooter";

  const [instructorsRes, vehiclesRes, lessonsRes] = await Promise.all([
    supabase
      .from("instructors")
      .select("id, users ( full_name, gender )")
      .eq("is_on_leave", false)
      .eq(instructorCol, true),
    supabase
      .from("vehicles")
      .select("id, code, model_name, registration_no")
      .eq("vehicle_kind", vehicleKind)
      .eq("status", "AVAILABLE"),
    supabase
      .from("lessons")
      .select("instructor_id, vehicle_id, start_time, end_time")
      .in("status", ["SCHEDULED", "IN_PROGRESS"])
      .lt("start_time", windowEndIso)
      .gt("end_time", windowStartIso),
  ]);

  if (instructorsRes.error) throw new AppError(500, instructorsRes.error.message, "DB_ERROR");
  if (vehiclesRes.error) throw new AppError(500, vehiclesRes.error.message, "DB_ERROR");
  if (lessonsRes.error) throw new AppError(500, lessonsRes.error.message, "DB_ERROR");

  const instructors = (instructorsRes.data || []).filter((inst) =>
    femaleOnly ? inst.users?.gender === "FEMALE" : true
  );
  const vehicles = vehiclesRes.data || [];
  const existingLessons = lessonsRes.data || [];

  if (instructors.length === 0 || vehicles.length === 0) {
    return [];
  }

  const nowMs = Date.now();
  const slots = [];

  for (let startMs = windowStartMs; startMs + durationMs <= windowEndMs; startMs += durationMs) {
    if (startMs <= nowMs) continue;

    const endMs = startMs + durationMs;
    const freeInstructors = instructors.filter(
      (inst) =>
        !existingLessons.some(
          (l) => l.instructor_id === inst.id && hasTimeOverlap(startMs, endMs, l.start_time, l.end_time)
        )
    );
    const freeVehicles = vehicles.filter(
      (veh) =>
        !existingLessons.some(
          (l) => l.vehicle_id === veh.id && hasTimeOverlap(startMs, endMs, l.start_time, l.end_time)
        )
    );

    if (freeInstructors.length > 0 && freeVehicles.length > 0) {
      slots.push({
        start_time: new Date(startMs).toISOString(),
        end_time: new Date(endMs).toISOString(),
        duration_mins: durationMins,
        available_instructors: freeInstructors.map((i) => ({
          id: i.id,
          full_name: i.users?.full_name || "Instructor",
          gender: i.users?.gender || "OTHER",
        })),
        available_vehicles: freeVehicles,
      });
    }
  }

  return slots;
}

export async function bookLearnerLesson(user, payload) {
  const {
    instructor_id,
    vehicle_id,
    start_time,
    duration_mins,
    lesson_kind = "REGULAR",
    pickup_required = false,
    pickup_address = null,
  } = payload;

  if (!instructor_id || !vehicle_id || !start_time) {
    throw new AppError(400, "instructor_id, vehicle_id, and start_time are required", "BAD_REQUEST");
  }

  const startDate = new Date(start_time);
  if (Number.isNaN(startDate.getTime()) || startDate.getTime() <= Date.now()) {
    throw new AppError(400, "start_time must be a valid future timestamp", "BAD_REQUEST");
  }

  const learner = await requireLearner(user, "id, pickup_address, date_of_birth");

  const [instructorRes, vehicleRes, enrollmentRes, invRes, usedRes] = await Promise.all([
    supabase
      .from("instructors")
      .select("id, user_id, is_on_leave")
      .eq("id", instructor_id)
      .maybeSingle(),
    supabase
      .from("vehicles")
      .select("id, vehicle_kind, status")
      .eq("id", vehicle_id)
      .maybeSingle(),
    supabase
      .from("enrollments")
      .select("id, total_lessons, lessons_completed, lessons_remaining")
      .eq("learner_id", learner.id)
      .eq("status", "ACTIVE")
      .maybeSingle(),
    supabase
      .from("invoices")
      .select("id, enrollment_id, total_amount, amount_paid, balance_due")
      .eq("learner_id", learner.id),
    supabase
      .from("lessons")
      .select("enrollment_id, status")
      .eq("learner_id", learner.id)
      .in("status", CONSUMING_LESSON_STATUSES),
  ]);

  if (!enrollmentRes.data) {
    throw new AppError(
      402,
      "Please select a course and make a payment before booking lessons.",
      "PAYMENT_REQUIRED"
    );
  }
  const invTotals = resolveInvoiceTotalsForEnrollment(enrollmentRes.data.id, invRes.data || []);
  const usedCount = Math.max(
    (usedRes.data || []).filter((l) => l.enrollment_id === enrollmentRes.data.id).length,
    Number(enrollmentRes.data.lessons_completed || 0)
  );
  const access = computeLessonPaymentAccess({
    totalLessons: enrollmentRes.data.total_lessons,
    usedLessons: usedCount,
    totalAmount: invTotals.total_amount,
    amountPaid: invTotals.amount_paid,
    balanceDue: invTotals.balance_due,
  });
  // #14: Enforce RTO minimum age eligibility when date_of_birth is recorded.
  const ageCheck = checkAgeEligibility(learner.date_of_birth, vehicleRes.data?.vehicle_kind || "CAR");
  if (!ageCheck.eligible) {
    throw new AppError(403, ageCheck.reason, "AGE_INELIGIBLE");
  }

  if (!access.can_book) {
    throw new AppError(402, access.block_message, access.block_reason || "PAYMENT_REQUIRED");
  }

  if (instructorRes.error) throw new AppError(500, instructorRes.error.message, "DB_ERROR");
  if (!instructorRes.data) throw new AppError(404, "Instructor not found", "NOT_FOUND");
  if (instructorRes.data.is_on_leave) {
    throw new AppError(409, "Instructor is currently on leave", "CONFLICT");
  }

  if (vehicleRes.error) throw new AppError(500, vehicleRes.error.message, "DB_ERROR");
  if (!vehicleRes.data) throw new AppError(404, "Vehicle not found", "NOT_FOUND");
  if (vehicleRes.data.status !== "AVAILABLE") {
    throw new AppError(409, "Vehicle is not available for booking", "CONFLICT");
  }

  const defaultDuration =
    lesson_kind === "REFRESHER" ? 60 : vehicleRes.data.vehicle_kind === "CAR" ? 45 : 30;
  const durationMins = Number(duration_mins) || defaultDuration;
  const endDate = new Date(startDate.getTime() + durationMins * 60 * 1000);

  // Check zero overlap for instructor, vehicle, or learner
  const { data: conflicts, error: conflictError } = await supabase
    .from("lessons")
    .select("id, instructor_id, vehicle_id, learner_id")
    .in("status", ["SCHEDULED", "IN_PROGRESS"])
    .lt("start_time", endDate.toISOString())
    .gt("end_time", startDate.toISOString())
    .or(
      `instructor_id.eq.${instructor_id},vehicle_id.eq.${vehicle_id},learner_id.eq.${learner.id}`
    );

  if (conflictError) throw new AppError(500, conflictError.message, "DB_ERROR");
  if (conflicts && conflicts.length > 0) {
    throw new AppError(409, "Selected slot conflicts with an existing lesson", "SLOT_CONFLICT");
  }

  const enrollment = enrollmentRes.data;
  const hasQuota = enrollment && enrollment.lessons_remaining > 0;
  const isExtraLesson = !hasQuota;
  const extraFeeCharged = isExtraLesson ? env.extraLessonFeeInr : 0;

  const { data: created, error: insertError } = await supabase
    .from("lessons")
    .insert({
      enrollment_id: enrollment?.id || null,
      learner_id: learner.id,
      instructor_id,
      vehicle_id,
      lesson_kind,
      status: "SCHEDULED",
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      duration_mins: durationMins,
      pickup_required: Boolean(pickup_required),
      pickup_address: pickup_required ? pickup_address || learner.pickup_address : null,
      is_extra_lesson: isExtraLesson,
      extra_fee_charged: extraFeeCharged,
    })
    .select()
    .single();

  if (insertError) {
    if (insertError.code === "23P01") {
      throw new AppError(409, "Slot was just booked by someone else", "SLOT_CONFLICT");
    }
    throw new AppError(500, insertError.message, "DB_ERROR");
  }

  // #8: Post-insert race-safety verification for partial-payment unlocked lesson cap.
  if (hasQuota && access.payment_status === "PARTIAL") {
    const { count: currentUsed } = await supabase
      .from("lessons")
      .select("id", { count: "exact", head: true })
      .eq("enrollment_id", enrollment.id)
      .in("status", CONSUMING_LESSON_STATUSES);

    if ((currentUsed || 0) > access.unlocked_lessons) {
      await supabase.from("lessons").delete().eq("id", created.id);
      throw new AppError(
        409,
        "Another booking just used your last unlocked lesson. Pay the next installment to unlock more lessons.",
        "CONCURRENT_QUOTA_EXCEEDED"
      );
    }
  }

  wsManager.broadcastEvent(
    "lesson.booked",
    { lesson: created },
    { targetRoles: ["ADMIN", "STAFF"], targetUserIds: [user.id, instructorRes.data.user_id] }
  );

  return created;
}

export async function rescheduleLearnerLesson(user, lessonId, { start_time, duration_mins }) {
  if (!start_time) {
    throw new AppError(400, "Please choose a new date and time.", "BAD_REQUEST");
  }

  // If a naive ISO string without timezone offset is sent, interpret it in IST (+05:30).
  const rawStart = String(start_time).trim();
  const hasTz = /(Z|[+-]\d{2}:\d{2})$/i.test(rawStart);
  const startDate = new Date(hasTz ? rawStart : `${rawStart}+05:30`);
  if (Number.isNaN(startDate.getTime()) || startDate.getTime() <= Date.now()) {
    throw new AppError(400, "Please choose a valid future date and time.", "BAD_REQUEST");
  }

  const learner = await requireLearner(user, "id");

  const { data: lesson, error: findError } = await supabase
    .from("lessons")
    .select(
      "id, instructor_id, vehicle_id, duration_mins, start_time, status, instructors ( user_id, shift, is_on_leave ), vehicles ( status )"
    )
    .eq("id", lessonId)
    .eq("learner_id", learner.id)
    .maybeSingle();

  if (findError) throw new AppError(500, findError.message, "DB_ERROR");
  if (!lesson) throw new AppError(404, "Lesson not found", "NOT_FOUND");
  if (lesson.status !== "SCHEDULED") {
    throw new AppError(400, "Only scheduled lessons can be rescheduled.", "BAD_REQUEST");
  }

  // #9: Enforce 3-hour late-reschedule cutoff, leave/breakdown status, operating hours, and shift window.
  if (isLateCancellation(lesson.start_time, new Date())) {
    throw new AppError(
      409,
      "Lessons cannot be rescheduled less than 3 hours before the current start time. Please contact the FirstGear desk.",
      "LATE_RESCHEDULE"
    );
  }
  if (lesson.instructors?.is_on_leave) {
    throw new AppError(409, "Your assigned instructor is currently on leave. Please contact the desk to reassign.", "INSTRUCTOR_ON_LEAVE");
  }
  if (lesson.vehicles?.status && lesson.vehicles.status !== "AVAILABLE") {
    throw new AppError(
      409,
      `Your assigned vehicle is currently unavailable (${lesson.vehicles.status.toLowerCase()}). Please contact the desk.`,
      "VEHICLE_UNAVAILABLE"
    );
  }

  const newDuration = Number(duration_mins) || lesson.duration_mins;
  const endDate = new Date(startDate.getTime() + newDuration * 60 * 1000);

  // Prevent rescheduling to the exact same slot.
  if (Math.abs(startDate.getTime() - new Date(lesson.start_time).getTime()) < 60_000) {
    throw new AppError(400, "Please pick a different date or time from your current slot.", "SAME_TIME");
  }

  const startIst = new Date(startDate.getTime() + IST_OFFSET_MS);
  const endIst = new Date(endDate.getTime() + IST_OFFSET_MS);
  const startMin = startIst.getUTCHours() * 60 + startIst.getUTCMinutes();
  const endMin = endIst.getUTCHours() * 60 + endIst.getUTCMinutes();
  if (startMin < 6 * 60 || endMin > 20 * 60) {
    throw new AppError(400, "Lessons must be scheduled between 6:00 AM and 8:00 PM IST.", "OUTSIDE_OPERATING_HOURS");
  }
  const shiftKey = lesson.instructors?.shift || "FULL_DAY";
  const [shiftStart, shiftEnd] = SHIFT_WINDOWS[shiftKey] || SHIFT_WINDOWS.FULL_DAY;
  if (startMin < shiftStart || endMin > shiftEnd) {
    const label =
      shiftKey === "MORNING"
        ? "Morning (6:00 AM – 1:00 PM)"
        : shiftKey === "EVENING"
          ? "Evening (1:00 PM – 8:00 PM)"
          : "Full Day (6:00 AM – 8:00 PM)";
    throw new AppError(
      409,
      `Selected time is outside your instructor's shift hours (${label}).`,
      "INSTRUCTOR_OFF_SHIFT"
    );
  }

  const { data: conflicts, error: conflictError } = await supabase
    .from("lessons")
    .select("id")
    .neq("id", lesson.id)
    .in("status", ["SCHEDULED", "IN_PROGRESS"])
    .lt("start_time", endDate.toISOString())
    .gt("end_time", startDate.toISOString())
    .or(
      `instructor_id.eq.${lesson.instructor_id},vehicle_id.eq.${lesson.vehicle_id},learner_id.eq.${learner.id}`
    );

  if (conflictError) throw new AppError(500, conflictError.message, "DB_ERROR");
  if (conflicts && conflicts.length > 0) {
    throw new AppError(409, "New time slot conflicts with an existing lesson", "SLOT_CONFLICT");
  }

  const { data: updated, error: updateError } = await supabase
    .from("lessons")
    .update({
      start_time: startDate.toISOString(),
      end_time: endDate.toISOString(),
      duration_mins: newDuration,
    })
    .eq("id", lesson.id)
    .select()
    .single();

  if (updateError) {
    if (updateError.code === "23P01") {
      throw new AppError(409, "New slot was just booked by someone else", "SLOT_CONFLICT");
    }
    throw new AppError(500, updateError.message, "DB_ERROR");
  }

  const targetUserIds = [user.id];
  if (lesson.instructors?.user_id) targetUserIds.push(lesson.instructors.user_id);

  wsManager.broadcastEvent(
    "lesson.rescheduled",
    { lesson: updated },
    { targetRoles: ["ADMIN", "STAFF"], targetUserIds }
  );

  return updated;
}

export async function cancelLearnerLesson(user, lessonId, { reason = null } = {}) {
  const learner = await requireLearner(user, "id");

  const { data: lesson, error: findError } = await supabase
    .from("lessons")
    .select("id, enrollment_id, start_time, status, is_extra_lesson, instructors ( user_id )")
    .eq("id", lessonId)
    .eq("learner_id", learner.id)
    .maybeSingle();

  if (findError) throw new AppError(500, findError.message, "DB_ERROR");
  if (!lesson) throw new AppError(404, "Lesson not found", "NOT_FOUND");
  if (lesson.status !== "SCHEDULED") {
    throw new AppError(400, "Only SCHEDULED lessons can be cancelled", "BAD_REQUEST");
  }

  const cancelledAt = new Date();
  const isLate = isLateCancellation(lesson.start_time, cancelledAt);
  const nextStatus = isLate ? "LATE_CANCELLED" : "CANCELLED";

  const { data: updated, error: updateError } = await supabase
    .from("lessons")
    .update({
      status: nextStatus,
      cancelled_at: cancelledAt.toISOString(),
      cancellation_reason: reason,
    })
    .eq("id", lesson.id)
    .select()
    .single();

  if (updateError) throw new AppError(500, updateError.message, "DB_ERROR");

  // #7 FIX: Booking never decrements `enrollments.lessons_remaining` (only completion does).
  // Early cancellation simply moves the lesson to CANCELLED (which no longer counts against
  // unlocked slots in CONSUMING_LESSON_STATUSES), avoiding the +1 quota inflation bug!
  const quotaRefunded = !isLate && !lesson.is_extra_lesson;

  const targetUserIds = [user.id];
  if (lesson.instructors?.user_id) targetUserIds.push(lesson.instructors.user_id);

  wsManager.broadcastEvent(
    "lesson.cancelled",
    { lesson: updated, is_late_cancellation: isLate, quota_refunded: quotaRefunded },
    { targetRoles: ["ADMIN", "STAFF"], targetUserIds }
  );

  return {
    lesson: updated,
    is_late_cancellation: isLate,
    quota_refunded: quotaRefunded,
    message: isLate
      ? "Cancelled within 3 hours — counts as 1 lesson from your unlocked quota."
      : "Lesson cancelled — your unlocked lesson slot is immediately freed for rebooking.",
  };
}

/**
 * #10: Withdraw / cancel an active enrollment before any lesson is completed or in progress.
 * Cancels upcoming scheduled lessons, sets enrollment to CANCELLED, and alerts Admin/Staff
 * if any partial/full payment was already collected (for credit note / refund review).
 */
export async function cancelLearnerEnrollment(user, enrollmentId, { reason = null } = {}) {
  const learner = await requireLearner(user, "id, parent_user_id");

  const { data: enrollment, error: enrErr } = await supabase
    .from("enrollments")
    .select("id, course_id, status, lessons_completed, course:courses(name)")
    .eq("id", enrollmentId)
    .eq("learner_id", learner.id)
    .maybeSingle();

  if (enrErr) throw new AppError(500, enrErr.message, "DB_ERROR");
  if (!enrollment) throw new AppError(404, "Enrollment not found.", "NOT_FOUND");
  if (enrollment.status !== "ACTIVE") {
    throw new AppError(409, "Only active enrollments can be cancelled.", "INVALID_STATE");
  }

  const { count: startedCount } = await supabase
    .from("lessons")
    .select("id", { count: "exact", head: true })
    .eq("enrollment_id", enrollment.id)
    .in("status", ["IN_PROGRESS", "COMPLETED"]);

  if ((startedCount || 0) > 0 || Number(enrollment.lessons_completed || 0) > 0) {
    throw new AppError(
      409,
      "Cannot withdraw after lessons have started. Contact FirstGear desk to switch or pause your course.",
      "LESSONS_ALREADY_STARTED"
    );
  }

  // Cancel upcoming scheduled lessons for this enrollment
  await supabase
    .from("lessons")
    .update({
      status: "CANCELLED",
      cancelled_at: new Date().toISOString(),
      cancellation_reason: reason || "Enrollment withdrawn by learner",
    })
    .eq("enrollment_id", enrollment.id)
    .eq("status", "SCHEDULED");

  const { error: updEnrErr } = await supabase
    .from("enrollments")
    .update({ status: "CANCELLED" })
    .eq("id", enrollment.id);

  if (updEnrErr) throw new AppError(500, updEnrErr.message, "DB_ERROR");

  // Handle linked invoice: zero out unpaid balance or flag refund review for Admin/Staff
  const { data: linkedInvoices } = await supabase
    .from("invoices")
    .select("id, invoice_number, amount_paid, balance_due, status")
    .eq("enrollment_id", enrollment.id);

  let paidAmountPendingRefund = 0;
  for (const inv of linkedInvoices || []) {
    paidAmountPendingRefund += Number(inv.amount_paid || 0);
    if (Number(inv.amount_paid || 0) <= 0.01 && inv.status === "UNPAID") {
      await supabase
        .from("invoices")
        .update({ balance_due: 0, updated_at: new Date().toISOString() })
        .eq("id", inv.id);
    }
  }

  if (paidAmountPendingRefund > 0) {
    const { data: admins } = await supabase
      .from("users")
      .select("id")
      .in("role", ["ADMIN", "STAFF"])
      .eq("is_active", true);

    if (admins && admins.length > 0) {
      await supabase.from("notifications").insert(
        admins.map((a) => ({
          user_id: a.id,
          title: "Enrollment Withdrawal — Refund Review",
          message: `Learner withdrew from ${enrollment.course?.name || "course"}. Paid amount Rs. ${paidAmountPendingRefund.toFixed(2)} needs refund/credit note review.`,
          category: "PAYMENT",
        }))
      );
    }
  }

  return {
    cancelled: true,
    enrollment_id: enrollment.id,
    refund_review_amount: Number(paidAmountPendingRefund.toFixed(2)),
    message:
      paidAmountPendingRefund > 0
        ? `Enrollment cancelled. Your paid amount (Rs. ${paidAmountPendingRefund.toFixed(2)}) has been flagged for FirstGear refund / credit note review.`
        : "Enrollment cancelled. You can now select a different course.",
  };
}

/**
 * #18: Detailed Quota Ledger — explains exactly which lessons consumed unlocked slots
 * and which early cancellations were freed back.
 */
export async function getLearnerQuotaLedger(user) {
  const learner = await requireLearner(user, "id");
  const { data: lessons, error } = await supabase
    .from("lessons")
    .select(
      "id, enrollment_id, lesson_kind, status, start_time, end_time, duration_mins, is_extra_lesson, cancellation_reason, vehicle:vehicles(code, model_name), instructor:instructors(user:users(full_name))"
    )
    .eq("learner_id", learner.id)
    .order("start_time", { ascending: false });

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  const entries = (lessons || []).map((l) => {
    const consumes = CONSUMING_LESSON_STATUSES.includes(l.status) && !l.is_extra_lesson;
    return {
      lesson_id: l.id,
      enrollment_id: l.enrollment_id,
      start_time: l.start_time,
      status: l.status,
      lesson_kind: l.lesson_kind,
      is_extra_lesson: Boolean(l.is_extra_lesson),
      consumes_quota: consumes,
      quota_impact: l.is_extra_lesson ? "EXTRA_PAID" : consumes ? "USED (-1)" : "FREED (0)",
      instructor_name: l.instructor?.user?.full_name || "-",
      vehicle_code: l.vehicle?.code || "-",
      reason: l.cancellation_reason || null,
    };
  });

  return {
    total_consumed: entries.filter((e) => e.consumes_quota).length,
    total_freed: entries.filter((e) => !e.consumes_quota && !e.is_extra_lesson).length,
    entries,
  };
}

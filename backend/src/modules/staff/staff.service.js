// Vrindha (Staff / Tutor Desk) — Supabase queries & business logic.
// This file talks directly to our Supabase PostgreSQL database.
import bcrypt from "bcryptjs";
import { supabase } from "../../config/supabase.js";
import { calculateGstInvoice, computeLicenceDates } from "../../utils/businessRules.js";
import { assertUniquePaymentReference } from "../../utils/paymentValidation.js";
import { AppError } from "../../utils/response.js";
import {
  formatShiftLabel,
  isActiveTeachingInstructor,
  validateLessonSlotConstraints,
} from "../../utils/slotScheduler.js";
import { getIstDayRange, parseIstDateTime } from "../../utils/time.js";
import { wsManager } from "../../utils/websocket.js";

// Existing dashboard summary function (counts for the Staff Dashboard page).
export async function getDashboardSummary() {
  const nowIso = new Date().toISOString();
  const cutoff = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [
    totalEnquiriesRes,
    enquiriesRes,
    activeLearnersRes,
    upcomingLessonsRes,
    kycRes,
    pendingLicencesRes,
    licencesRes,
    unpaidInvoicesRes,
  ] = await Promise.all([
    supabase.from("enquiries").select("id", { count: "exact", head: true }),
    supabase
      .from("enquiries")
      .select("id", { count: "exact", head: true })
      .in("status", ["NEW", "FOLLOW_UP", "TRIAL_BOOKED"]),
    supabase
      .from("enrollments")
      .select("id", { count: "exact", head: true })
      .eq("status", "ACTIVE"),
    supabase
      .from("lessons")
      .select("id", { count: "exact", head: true })
      .in("status", ["SCHEDULED", "IN_PROGRESS"])
      .gte("start_time", nowIso),
    supabase.from("learners").select("id", { count: "exact", head: true }).eq("kyc_verified", false),
    supabase
      .from("licence_applications")
      .select("id", { count: "exact", head: true })
      .neq("stage", "DL_PASSED"),
    supabase
      .from("licence_applications")
      .select("id", { count: "exact", head: true })
      .not("ll_expiry_date", "is", null)
      .lte("ll_expiry_date", cutoff),
    supabase
      .from("invoices")
      .select("id, balance_due")
      .in("status", ["UNPAID", "PARTIAL"]),
  ]);

  if (totalEnquiriesRes.error) throw new AppError(500, totalEnquiriesRes.error.message, "DB_ERROR");
  if (enquiriesRes.error) throw new AppError(500, enquiriesRes.error.message, "DB_ERROR");
  if (activeLearnersRes.error) throw new AppError(500, activeLearnersRes.error.message, "DB_ERROR");
  if (upcomingLessonsRes.error) throw new AppError(500, upcomingLessonsRes.error.message, "DB_ERROR");
  if (kycRes.error) throw new AppError(500, kycRes.error.message, "DB_ERROR");
  if (pendingLicencesRes.error) throw new AppError(500, pendingLicencesRes.error.message, "DB_ERROR");
  if (licencesRes.error) throw new AppError(500, licencesRes.error.message, "DB_ERROR");
  if (unpaidInvoicesRes.error) throw new AppError(500, unpaidInvoicesRes.error.message, "DB_ERROR");

  const unpaidInvoices = unpaidInvoicesRes.data || [];
  const pendingBalanceTotal = unpaidInvoices.reduce(
    (sum, invoice) => sum + Number(invoice.balance_due || 0),
    0
  );

  return {
    total_enquiries_count: totalEnquiriesRes.count || 0,
    pending_enquiries_count: enquiriesRes.count || 0,
    active_learners_count: activeLearnersRes.count || 0,
    upcoming_lessons_count: upcomingLessonsRes.count || 0,
    pending_kyc_count: kycRes.count || 0,
    pending_licences_count: pendingLicencesRes.count || 0,
    expiring_licences_count: licencesRes.count || 0,
    unpaid_invoices_count: unpaidInvoices.length,
    pending_balance_total: Number(pendingBalanceTotal.toFixed(2)),
  };
}

// ============================================================================
// 1. FETCH ALL ENQUIRIES (newest first)
// ============================================================================
// Runs the SQL equivalent of:
//   SELECT * FROM enquiries ORDER BY created_at DESC;
export async function getAllEnquiries() {
  // Call Supabase and wait for the result using await.
  const result = await supabase
    .from("enquiries")
    .select("*")
    .order("created_at", { ascending: false });

  // If Supabase returned an error, stop and throw an AppError.
  if (result.error) {
    throw new AppError(500, result.error.message, "DB_ERROR");
  }

  // Return the list of enquiries (or an empty array if no rows exist).
  return result.data || [];
}

// ============================================================================
// 2. CREATE A NEW ENQUIRY
// ============================================================================
// Runs the SQL equivalent of:
//   INSERT INTO enquiries (full_name, phone, source, vehicle_kind, ...)
//   VALUES (...) RETURNING *;
export async function createEnquiry(enquiryInput, staffUserId) {
  // Read and clean each field from enquiryInput.
  const cleanName = String(enquiryInput.full_name || "").trim();
  const cleanPhone = String(enquiryInput.phone || "").trim();
  const cleanEmail = String(enquiryInput.email || "").trim().toLowerCase();
  const cleanPickupAddress = String(enquiryInput.pickup_address || "").trim();
  const cleanNotes = String(enquiryInput.notes || "").trim();

  // Simple safety check: make sure name and phone are not empty.
  if (cleanName === "") {
    throw new AppError(400, "Name is required.", "VALIDATION_ERROR");
  }
  if (cleanPhone === "") {
    throw new AppError(400, "Phone number is required.", "VALIDATION_ERROR");
  }

  // Normalize source to uppercase to match the database enum:
  // 'CALL', 'WALK_IN', 'WHATSAPP', 'WEBSITE'
  const rawSource = String(enquiryInput.source || "CALL").trim().toUpperCase();
  const cleanSource = rawSource.replaceAll("-", "_").replaceAll(" ", "_");

  // Normalize vehicle_kind to uppercase to match the database enum:
  // 'CAR', 'SCOOTER'
  const cleanVehicleKind = String(enquiryInput.vehicle_kind || "CAR").trim().toUpperCase();

  // If staff typed a pickup address, mark needs_pickup as true.
  let needsPickup = false;
  if (cleanPickupAddress !== "") {
    needsPickup = true;
  }

  // Normalize gender to uppercase to match the database enum:
  // 'MALE', 'FEMALE', 'OTHER'
  const cleanGender = String(enquiryInput.gender || "OTHER").trim().toUpperCase();

  // Build the exact row object using column names from database/schema.sql.
  const newRow = {
    full_name: cleanName,
    phone: cleanPhone,
    email: cleanEmail === "" ? null : cleanEmail,
    gender: cleanGender,
    source: cleanSource,
    vehicle_kind: cleanVehicleKind,
    pickup_address: cleanPickupAddress === "" ? null : cleanPickupAddress,
    needs_pickup: needsPickup,
    notes: cleanNotes === "" ? null : cleanNotes,
    status: "NEW",
    assigned_staff_id: staffUserId || null,
  };

  // Insert the row into Supabase and ask it to return the newly created row.
  const result = await supabase
    .from("enquiries")
    .insert(newRow)
    .select("*")
    .single();

  // If Supabase returned an error, throw it so the controller sends HTTP 500.
  if (result.error) {
    throw new AppError(500, result.error.message, "DB_ERROR");
  }

  return result.data;
}

// ============================================================================
// 3. CONVERT AN ENQUIRY INTO A LEARNER (1-click, no re-typing)
// ============================================================================
// Steps:
//   Step A: Find the enquiry by its id.
//   Step B: Make sure it is not already converted.
//   Step C: Find or create a login account in the `users` table
//           (required because `learners.user_id` points to `users.id`).
//   Step D: Insert the learner's details into the `learners` table.
//   Step E: Update the enquiry status to 'CONVERTED'.
export async function convertEnquiryToLearner(enquiryId) {
  // --- Step A: Fetch the enquiry from Supabase ---
  const enquiryResult = await supabase
    .from("enquiries")
    .select("*")
    .eq("id", enquiryId)
    .maybeSingle();

  if (enquiryResult.error) {
    if (enquiryResult.error.code === "22P02") {
      throw new AppError(400, "Invalid enquiry ID format.", "VALIDATION_ERROR");
    }
    throw new AppError(500, enquiryResult.error.message, "DB_ERROR");
  }

  const enquiry = enquiryResult.data;
  if (!enquiry) {
    throw new AppError(404, "Enquiry not found.", "NOT_FOUND");
  }

  // --- Step B: Stop if this enquiry was already converted ---
  if (enquiry.status === "CONVERTED") {
    throw new AppError(409, "This enquiry is already converted to a learner.", "ALREADY_CONVERTED");
  }

  // --- Step C: Find an existing user by phone (or create a new user) ---
  let learnerUserId = null;

  const existingUserByPhone = await supabase
    .from("users")
    .select("id, role")
    .eq("phone", enquiry.phone)
    .maybeSingle();

  if (existingUserByPhone.error) {
    throw new AppError(500, existingUserByPhone.error.message, "DB_ERROR");
  }

  if (existingUserByPhone.data) {
    // Only reuse the user if their role is LEARNER.
    if (existingUserByPhone.data.role !== "LEARNER") {
      throw new AppError(
        409,
        "A staff, instructor, admin, or parent account already uses this phone number.",
        "USER_EXISTS"
      );
    }
    learnerUserId = existingUserByPhone.data.id;
  } else {
    // Create a clean email address if the enquiry did not include one.
    let learnerEmail = enquiry.email;
    if (!learnerEmail || String(learnerEmail).trim() === "") {
      const phoneDigitsOnly = String(enquiry.phone).replace(/[^0-9]/g, "");
      learnerEmail = "learner." + phoneDigitsOnly + "@firstgear.local";
    }

    // Check if that email is already used by another user account.
    const existingUserByEmail = await supabase
      .from("users")
      .select("id, role")
      .eq("email", learnerEmail)
      .maybeSingle();

    if (existingUserByEmail.error) {
      throw new AppError(500, existingUserByEmail.error.message, "DB_ERROR");
    }

    if (existingUserByEmail.data) {
      if (existingUserByEmail.data.role !== "LEARNER") {
        throw new AppError(
          409,
          "Another account already uses this email address.",
          "USER_EXISTS"
        );
      }
      learnerUserId = existingUserByEmail.data.id;
    } else {
      // Hash a temporary starter password before saving to the users table.
      // (Passwords must never be stored as plain text.)
      const tempPasswordHash = await bcrypt.hash("FirstGear@123", 10);

      const createUserResult = await supabase
        .from("users")
        .insert({
          email: learnerEmail,
          phone: enquiry.phone,
          password_hash: tempPasswordHash,
          full_name: enquiry.full_name,
          role: "LEARNER",
          gender: enquiry.gender || "OTHER",
          is_active: true,
        })
        .select("id")
        .single();

      if (createUserResult.error) {
        throw new AppError(500, createUserResult.error.message, "DB_ERROR");
      }

      learnerUserId = createUserResult.data.id;
    }
  }

  // --- Step D: Check if learner profile exists, otherwise insert it ---
  let learner = null;

  const existingLearnerResult = await supabase
    .from("learners")
    .select("*")
    .eq("user_id", learnerUserId)
    .maybeSingle();

  if (existingLearnerResult.error) {
    throw new AppError(500, existingLearnerResult.error.message, "DB_ERROR");
  }

  if (existingLearnerResult.data) {
    learner = existingLearnerResult.data;
  } else {
    // Copy the enquiry details directly into the learners table.
    const createLearnerResult = await supabase
      .from("learners")
      .insert({
        user_id: learnerUserId,
        pickup_address: enquiry.pickup_address || null,
        needs_pickup: Boolean(enquiry.needs_pickup),
        prefers_female_instructor: Boolean(enquiry.prefers_female_instructor),
        has_existing_ll: Boolean(enquiry.has_existing_ll),
      })
      .select("*")
      .single();

    if (createLearnerResult.error) {
      throw new AppError(500, createLearnerResult.error.message, "DB_ERROR");
    }

    learner = createLearnerResult.data;
  }

  // --- Step E: Update the enquiry status to 'CONVERTED' ---
  const updateEnquiryResult = await supabase
    .from("enquiries")
    .update({
      status: "CONVERTED",
      converted_learner_id: learner.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", enquiry.id)
    .select("*")
    .single();

  if (updateEnquiryResult.error) {
    throw new AppError(500, updateEnquiryResult.error.message, "DB_ERROR");
  }

  // Return both the updated enquiry and the learner record.
  return {
    enquiry: updateEnquiryResult.data,
    learner: learner,
  };
}

// ============================================================================
// 4. LEARNERS MODULE (List, Detail, Update)
// ============================================================================
// Exact select using columns from database/schema.sql (`learners` + linked tables).
const LEARNER_SELECT = `
  id,
  user_id,
  parent_user_id,
  date_of_birth,
  address,
  pickup_address,
  needs_pickup,
  prefers_female_instructor,
  has_existing_ll,
  primary_vehicle_id,
  id_proof_url,
  address_proof_url,
  photo_url,
  digital_signature_url,
  enrollment_signed_at,
  kyc_verified,
  created_at,
  updated_at,
  user:users!learners_user_id_fkey(id, full_name, email, phone, gender, is_active),
  parent:users!learners_parent_user_id_fkey(id, full_name, phone, email),
  primary_vehicle:vehicles(id, code, model_name, registration_no, vehicle_kind),
  enrollments(id, status, total_lessons, lessons_completed, lessons_remaining, extra_lessons_taken, start_date, completed_at, course:courses(id, name, code)),
  invoices(id, invoice_number, total_amount, amount_paid, balance_due, status, due_date),
  licence_applications(id, stage, ll_number, ll_issue_date, dl_eligible_date, ll_expiry_date, dl_test_date, dl_number, attempt_count)
`;

const ENROLLMENT_STATUS_FILTERS = ["ACTIVE", "COMPLETED", "PAUSED", "CANCELLED"];

// Formats a joined learner row into a consistent shape for the Staff API.
function formatLearnerRecord(row) {
  const enrollments = row.enrollments || [];
  const activeEnrollment =
    enrollments.find((enrollment) => enrollment.status === "ACTIVE") ||
    enrollments[0] ||
    null;

  const invoices = row.invoices || [];
  const totalPaid = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.amount_paid || 0),
    0
  );
  const balanceDue = invoices.reduce(
    (sum, invoice) => sum + Number(invoice.balance_due || 0),
    0
  );

  const licenceApplications = row.licence_applications || [];
  const latestLicence = licenceApplications[0] || null;

  const docsUploadedCount = [
    row.id_proof_url,
    row.address_proof_url,
    row.photo_url,
  ].filter(Boolean).length;

  return {
    id: row.id,
    user_id: row.user_id,
    parent_user_id: row.parent_user_id,
    full_name: row.user?.full_name || "Unknown",
    email: row.user?.email || "",
    phone: row.user?.phone || "",
    gender: row.user?.gender || null,
    is_active: row.user?.is_active ?? true,
    parent_name: row.parent?.full_name || null,
    parent_phone: row.parent?.phone || null,
    parent_email: row.parent?.email || null,
    date_of_birth: row.date_of_birth,
    address: row.address,
    pickup_address: row.pickup_address,
    needs_pickup: Boolean(row.needs_pickup),
    prefers_female_instructor: Boolean(row.prefers_female_instructor),
    has_existing_ll: Boolean(row.has_existing_ll),
    primary_vehicle_id: row.primary_vehicle_id,
    primary_vehicle: row.primary_vehicle || null,
    id_proof_url: row.id_proof_url,
    address_proof_url: row.address_proof_url,
    photo_url: row.photo_url,
    digital_signature_url: row.digital_signature_url,
    enrollment_signed_at: row.enrollment_signed_at,
    kyc_verified: Boolean(row.kyc_verified),
    docs_uploaded_count: docsUploadedCount,
    has_signature: Boolean(row.digital_signature_url),
    course_name: activeEnrollment?.course?.name || null,
    enrollment_status: activeEnrollment?.status || null,
    lessons_completed: activeEnrollment?.lessons_completed ?? 0,
    lessons_remaining: activeEnrollment?.lessons_remaining ?? 0,
    total_lessons: activeEnrollment?.total_lessons ?? 0,
    total_paid: Number(totalPaid.toFixed(2)),
    balance_due: Number(balanceDue.toFixed(2)),
    licence_stage: latestLicence?.stage || null,
    enrollments: enrollments,
    invoices: invoices,
    licence_applications: licenceApplications,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

// Helper to translate Supabase errors cleanly into AppError.
function throwLearnerDbError(error) {
  if (error.code === "22P02") {
    throw new AppError(400, "Invalid learner ID format.", "VALIDATION_ERROR");
  }
  if (error.code === "22008" || error.code === "22007") {
    throw new AppError(400, "Invalid date value.", "VALIDATION_ERROR");
  }
  throw new AppError(500, error.message, "DB_ERROR");
}

// Fetch learners ordered by created_at descending, with optional search & status filter.
export async function getAllLearners({ search = "", status = "" } = {}) {
  const result = await supabase
    .from("learners")
    .select(LEARNER_SELECT)
    .order("created_at", { ascending: false });

  if (result.error) {
    throw new AppError(500, result.error.message, "DB_ERROR");
  }

  const term = String(search || "").trim().toLowerCase();
  const normalizedStatus = String(status || "").trim().toUpperCase();

  return (result.data || [])
    .map(formatLearnerRecord)
    .filter((learner) => {
      // Optional status filter (supports enrollment_status values + KYC status values).
      if (normalizedStatus !== "" && normalizedStatus !== "ALL") {
        if (normalizedStatus === "KYC_VERIFIED" || normalizedStatus === "VERIFIED") {
          if (!learner.kyc_verified) return false;
        } else if (normalizedStatus === "KYC_PENDING" || normalizedStatus === "PENDING") {
          if (learner.kyc_verified) return false;
        } else if (normalizedStatus === "NOT_ENROLLED") {
          if (learner.enrollment_status !== null) return false;
        } else if (ENROLLMENT_STATUS_FILTERS.includes(normalizedStatus)) {
          if (learner.enrollment_status !== normalizedStatus) return false;
        } else {
          return false;
        }
      }

      // Optional case-insensitive search on name or phone.
      if (term !== "") {
        const matchesName = learner.full_name.toLowerCase().includes(term);
        const matchesPhone = learner.phone.toLowerCase().includes(term);
        if (!matchesName && !matchesPhone) {
          return false;
        }
      }

      return true;
    });
}

// Fetch a single learner by ID, throwing 404 AppError if not found.
export async function getLearnerById(id) {
  const result = await supabase
    .from("learners")
    .select(LEARNER_SELECT)
    .eq("id", id)
    .maybeSingle();

  if (result.error) {
    throwLearnerDbError(result.error);
  }

  if (!result.data) {
    throw new AppError(404, "Learner not found.", "NOT_FOUND");
  }

  return formatLearnerRecord(result.data);
}

// Update editable learner details using only valid columns from database/schema.sql.
export async function updateLearner(id, data = {}) {
  const updates = {};

  if (Object.prototype.hasOwnProperty.call(data, "date_of_birth")) {
    const rawDob = data.date_of_birth;
    updates.date_of_birth =
      rawDob === null || String(rawDob).trim() === "" ? null : String(rawDob).trim();
  }

  if (Object.prototype.hasOwnProperty.call(data, "address")) {
    const rawAddress = data.address;
    updates.address =
      rawAddress === null || String(rawAddress).trim() === ""
        ? null
        : String(rawAddress).trim();
  }

  if (Object.prototype.hasOwnProperty.call(data, "pickup_address")) {
    const rawPickup = data.pickup_address;
    updates.pickup_address =
      rawPickup === null || String(rawPickup).trim() === ""
        ? null
        : String(rawPickup).trim();
  }

  if (Object.prototype.hasOwnProperty.call(data, "needs_pickup")) {
    updates.needs_pickup = Boolean(data.needs_pickup);
  }

  if (Object.prototype.hasOwnProperty.call(data, "prefers_female_instructor")) {
    updates.prefers_female_instructor = Boolean(data.prefers_female_instructor);
  }

  if (Object.prototype.hasOwnProperty.call(data, "has_existing_ll")) {
    updates.has_existing_ll = Boolean(data.has_existing_ll);
  }

  if (Object.prototype.hasOwnProperty.call(data, "kyc_verified")) {
    updates.kyc_verified = Boolean(data.kyc_verified);
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(400, "No valid learner fields provided to update.", "VALIDATION_ERROR");
  }

  updates.updated_at = new Date().toISOString();

  const result = await supabase
    .from("learners")
    .update(updates)
    .eq("id", id)
    .select(LEARNER_SELECT)
    .maybeSingle();

  if (result.error) {
    throwLearnerDbError(result.error);
  }

  if (!result.data) {
    throw new AppError(404, "Learner not found.", "NOT_FOUND");
  }

  return formatLearnerRecord(result.data);
}

// ============================================================================
// 5. ADMISSIONS MODULE (List, Confirm Enrollment + GST Invoice, Update Status)
// ============================================================================
function buildInvoiceNumber() {
  const year = new Date().getFullYear();
  const suffix = String(Date.now()).slice(-6);
  const random = String(Math.floor(Math.random() * 90) + 10);
  return `FG-${year}-${suffix}${random}`;
}

export async function getAdmissionsOverview() {
  const [enquiriesRes, enrollmentsRes, learnersRes, coursesRes] = await Promise.all([
    supabase
      .from("enquiries")
      .select(
        "id, full_name, phone, email, source, vehicle_kind, status, needs_pickup, pickup_address, converted_learner_id, interested_course_id, created_at, interested_course:courses(id, name, code)"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("enrollments")
      .select(
        "id, learner_id, course_id, status, total_lessons, lessons_completed, lessons_remaining, extra_lessons_taken, start_date, completed_at, created_at, learner:learners(id, kyc_verified, user:users!learners_user_id_fkey(id, full_name, phone, email)), course:courses(id, name, code, school_fee, govt_rto_fee, total_lessons)"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("learners")
      .select("id, user:users!learners_user_id_fkey(full_name, phone)")
      .order("created_at", { ascending: false }),
    supabase
      .from("courses")
      .select("id, code, name, vehicle_kind, school_fee, govt_rto_fee, total_lessons, lesson_duration_mins, includes_licence_support")
      .eq("is_active", true)
      .order("school_fee", { ascending: true }),
  ]);

  if (enquiriesRes.error) throw new AppError(500, enquiriesRes.error.message, "DB_ERROR");
  if (enrollmentsRes.error) throw new AppError(500, enrollmentsRes.error.message, "DB_ERROR");
  if (learnersRes.error) throw new AppError(500, learnersRes.error.message, "DB_ERROR");
  if (coursesRes.error) throw new AppError(500, coursesRes.error.message, "DB_ERROR");

  const convertedEnquiries = (enquiriesRes.data || []).filter(
    (e) => e.status === "CONVERTED" && Boolean(e.converted_learner_id)
  );
  const convertedLearnerMap = new Map();
  for (const e of convertedEnquiries) {
    if (!convertedLearnerMap.has(e.converted_learner_id)) {
      convertedLearnerMap.set(e.converted_learner_id, e);
    }
  }

  const pendingConversionCount = (enquiriesRes.data || []).filter(
    (e) => e.status !== "CONVERTED" && e.status !== "LOST"
  ).length;

  // ONLY learners who were converted from an enquiry are eligible for new admission.
  const learners = (learnersRes.data || [])
    .filter((row) => convertedLearnerMap.has(row.id))
    .map((row) => {
      const enq = convertedLearnerMap.get(row.id);
      return {
        id: row.id,
        full_name: row.user?.full_name || "Unknown",
        phone: row.user?.phone || "",
        source: enq?.source || null,
        interested_course_id: enq?.interested_course_id || null,
      };
    });

  return {
    enquiries: enquiriesRes.data || [],
    enrollments: enrollmentsRes.data || [],
    learners,
    courses: coursesRes.data || [],
    pending_conversion_count: pendingConversionCount,
  };
}

export async function createAdmission({
  learner_id,
  course_id,
  start_date,
  create_invoice = true,
}) {
  // Check learner exists.
  const learnerRes = await supabase
    .from("learners")
    .select("id")
    .eq("id", learner_id)
    .maybeSingle();

  if (learnerRes.error) throwLearnerDbError(learnerRes.error);
  if (!learnerRes.data) throw new AppError(404, "Learner not found.", "NOT_FOUND");

  // Enforce: Only people converted from an enquiry can be admitted here.
  const convertedCheck = await supabase
    .from("enquiries")
    .select("id")
    .eq("status", "CONVERTED")
    .eq("converted_learner_id", learner_id)
    .limit(1)
    .maybeSingle();

  if (convertedCheck.error) throw new AppError(500, convertedCheck.error.message, "DB_ERROR");
  if (!convertedCheck.data) {
    throw new AppError(
      403,
      "Only enquiries converted to a learner can be admitted here. Convert the enquiry first from the Enquiries page.",
      "LEARNER_NOT_CONVERTED"
    );
  }

  // Check course exists.
  const courseRes = await supabase
    .from("courses")
    .select("id, name, total_lessons, school_fee, govt_rto_fee, includes_licence_support")
    .eq("id", course_id)
    .maybeSingle();

  if (courseRes.error) {
    if (courseRes.error.code === "22P02") {
      throw new AppError(400, "Invalid course ID format.", "VALIDATION_ERROR");
    }
    throw new AppError(500, courseRes.error.message, "DB_ERROR");
  }
  const course = courseRes.data;
  if (!course) throw new AppError(404, "Course not found.", "NOT_FOUND");

  // Prevent duplicate active enrollment for the same course.
  const duplicateRes = await supabase
    .from("enrollments")
    .select("id")
    .eq("learner_id", learner_id)
    .eq("course_id", course_id)
    .eq("status", "ACTIVE")
    .maybeSingle();

  if (duplicateRes.error) throw new AppError(500, duplicateRes.error.message, "DB_ERROR");
  if (duplicateRes.data) {
    throw new AppError(
      409,
      "This learner already has an active enrollment for the selected course.",
      "ALREADY_ENROLLED"
    );
  }

  // Insert enrollment row.
  const enrollmentDate = start_date || new Date().toISOString().slice(0, 10);
  const enrollmentRes = await supabase
    .from("enrollments")
    .insert({
      learner_id,
      course_id,
      status: "ACTIVE",
      total_lessons: course.total_lessons,
      lessons_completed: 0,
      lessons_remaining: course.total_lessons,
      extra_lessons_taken: 0,
      start_date: enrollmentDate,
    })
    .select(
      "id, learner_id, course_id, status, total_lessons, lessons_completed, lessons_remaining, extra_lessons_taken, start_date, completed_at, created_at, learner:learners(id, kyc_verified, user:users!learners_user_id_fkey(id, full_name, phone, email)), course:courses(id, name, code, school_fee, govt_rto_fee, total_lessons)"
    )
    .single();

  if (enrollmentRes.error) throw new AppError(500, enrollmentRes.error.message, "DB_ERROR");
  const enrollment = enrollmentRes.data;

  // Create initial GST-split invoice (18% GST on school fee, 0% GST on govt RTO fee).
  let invoice = null;
  if (create_invoice) {
    const amounts = calculateGstInvoice(course.school_fee, course.govt_rto_fee);
    const dueDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const invoiceRes = await supabase
      .from("invoices")
      .insert({
        invoice_number: buildInvoiceNumber(),
        learner_id,
        enrollment_id: enrollment.id,
        school_fee: amounts.school_fee,
        cgst_amount: amounts.cgst_amount,
        sgst_amount: amounts.sgst_amount,
        govt_rto_fee: amounts.govt_rto_fee,
        total_amount: amounts.total_amount,
        amount_paid: 0,
        balance_due: amounts.total_amount,
        status: "UNPAID",
        due_date: dueDate,
      })
      .select("*")
      .single();

    if (invoiceRes.error) throw new AppError(500, invoiceRes.error.message, "DB_ERROR");
    invoice = invoiceRes.data;
  }

  // Create initial RTO licence application if the course includes licence support.
  let licenceApplication = null;
  if (course.includes_licence_support) {
    const licenceRes = await supabase
      .from("licence_applications")
      .insert({
        learner_id,
        enrollment_id: enrollment.id,
        stage: "DOCUMENTS_PENDING",
      })
      .select("*")
      .single();

    if (licenceRes.error) throw new AppError(500, licenceRes.error.message, "DB_ERROR");
    licenceApplication = licenceRes.data;
  }

  return {
    enrollment,
    invoice,
    licence_application: licenceApplication,
  };
}

export async function updateAdmissionStatus(enrollmentId, status) {
  const updates = { status };
  if (status === "COMPLETED") {
    updates.completed_at = new Date().toISOString();
  } else {
    updates.completed_at = null;
  }

  const result = await supabase
    .from("enrollments")
    .update(updates)
    .eq("id", enrollmentId)
    .select(
      "id, learner_id, course_id, status, total_lessons, lessons_completed, lessons_remaining, extra_lessons_taken, start_date, completed_at, created_at, learner:learners(id, kyc_verified, user:users!learners_user_id_fkey(id, full_name, phone, email)), course:courses(id, name, code, school_fee, govt_rto_fee, total_lessons)"
    )
    .maybeSingle();

  if (result.error) {
    if (result.error.code === "22P02") {
      throw new AppError(400, "Invalid enrollment ID format.", "VALIDATION_ERROR");
    }
    throw new AppError(500, result.error.message, "DB_ERROR");
  }

  if (!result.data) {
    throw new AppError(404, "Admission / enrollment not found.", "NOT_FOUND");
  }

  return result.data;
}

// ============================================================================
// 6. TIMETABLE MODULE (List, Create Lesson Slot, Update Lesson Status)
// ============================================================================
const TIMETABLE_LESSON_SELECT = `
  id, enrollment_id, learner_id, instructor_id, vehicle_id,
  lesson_kind, status, start_time, end_time, duration_mins,
  pickup_required, pickup_address, is_extra_lesson, extra_fee_charged,
  cancelled_at, cancellation_reason, created_at, updated_at,
  learner:learners(id, pickup_address, needs_pickup, user:users!learners_user_id_fkey(id, full_name, phone)),
  instructor:instructors(id, user_id, shift, can_teach_car, can_teach_scooter, is_on_leave, user:users!instructors_user_id_fkey(id, full_name, phone, gender)),
  vehicle:vehicles(id, code, model_name, registration_no, vehicle_kind, status),
  enrollment:enrollments(id, status, lessons_remaining, course:courses(name, code, vehicle_kind))
`;

async function assertNoLearnerOverlap({ learnerId, startIso, endIso, excludeLessonId = null }) {
  let query = supabase
    .from("lessons")
    .select("id, start_time, end_time")
    .eq("learner_id", learnerId)
    .in("status", ["SCHEDULED", "IN_PROGRESS"])
    .lt("start_time", endIso)
    .gt("end_time", startIso);

  if (excludeLessonId) {
    query = query.neq("id", excludeLessonId);
  }

  const { data: conflicts, error } = await query.limit(1);
  if (error) throw new AppError(500, error.message, "DB_ERROR");
  if (conflicts && conflicts.length > 0) {
    throw new AppError(
      409,
      "This learner already has another lesson booked during the selected time slot.",
      "LEARNER_CONFLICT"
    );
  }
}

async function fetchAssignmentEntities({ instructorId, vehicleId, learnerId = null }) {
  const queries = [
    supabase
      .from("instructors")
      .select(
        "id, user_id, staff_kind, shift, can_teach_car, can_teach_scooter, is_on_leave, user:users!instructors_user_id_fkey(id, full_name, phone, is_active)"
      )
      .eq("id", instructorId)
      .maybeSingle(),
    supabase
      .from("vehicles")
      .select("id, code, model_name, registration_no, vehicle_kind, status")
      .eq("id", vehicleId)
      .maybeSingle(),
  ];

  if (learnerId) {
    queries.push(
      supabase
        .from("learners")
        .select("id, user_id")
        .eq("id", learnerId)
        .maybeSingle()
    );
  }

  const [instRes, vehRes, learnerRes] = await Promise.all(queries);
  if (instRes.error) {
    if (instRes.error.code === "22P02") {
      throw new AppError(400, "Invalid instructor ID.", "VALIDATION_ERROR");
    }
    throw new AppError(500, instRes.error.message, "DB_ERROR");
  }
  if (vehRes.error) {
    if (vehRes.error.code === "22P02") {
      throw new AppError(400, "Invalid vehicle ID.", "VALIDATION_ERROR");
    }
    throw new AppError(500, vehRes.error.message, "DB_ERROR");
  }
  if (learnerRes?.error) {
    if (learnerRes.error.code === "22P02") {
      throw new AppError(400, "Invalid learner ID.", "VALIDATION_ERROR");
    }
    throw new AppError(500, learnerRes.error.message, "DB_ERROR");
  }
  if (learnerId && !learnerRes?.data) {
    throw new AppError(404, "Learner not found.", "NOT_FOUND");
  }

  return {
    instructor: instRes.data || null,
    vehicle: vehRes.data || null,
    learner: learnerRes?.data || null,
  };
}

export async function getTimetable({ date = "", status = "", instructorId = "" } = {}) {
  let lessonsQuery = supabase
    .from("lessons")
    .select(TIMETABLE_LESSON_SELECT)
    .order("start_time", { ascending: true });

  if (date !== "") {
    // Use exact IST calendar-day bounds so early-morning lessons (00:00–05:29 IST) match the right day.
    const noonIstUtc = parseIstDateTime(`${date}T12:00`);
    const dayRange = getIstDayRange(noonIstUtc);
    lessonsQuery = lessonsQuery
      .gte("start_time", dayRange.start.toISOString())
      .lt("start_time", dayRange.end.toISOString());
  }

  if (status !== "" && status !== "ALL") {
    lessonsQuery = lessonsQuery.eq("status", status);
  }

  if (instructorId !== "" && instructorId !== "ALL") {
    lessonsQuery = lessonsQuery.eq("instructor_id", instructorId);
  }

  const [lessonsRes, learnersRes, instructorsRes, vehiclesRes] = await Promise.all([
    lessonsQuery,
    supabase
      .from("learners")
      .select(
        "id, pickup_address, needs_pickup, user:users!learners_user_id_fkey(full_name, phone), enrollments(id, status, course:courses(name, vehicle_kind))"
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("instructors")
      .select(
        "id, staff_kind, shift, can_teach_car, can_teach_scooter, is_on_leave, leave_note, user:users!instructors_user_id_fkey(id, full_name, phone, gender, is_active)"
      )
      .eq("staff_kind", "INSTRUCTOR")
      .order("created_at", { ascending: true }),
    supabase
      .from("vehicles")
      .select("id, code, model_name, registration_no, vehicle_kind, status")
      .order("code", { ascending: true }),
  ]);

  if (lessonsRes.error) throw new AppError(500, lessonsRes.error.message, "DB_ERROR");
  if (learnersRes.error) throw new AppError(500, learnersRes.error.message, "DB_ERROR");
  if (instructorsRes.error) throw new AppError(500, instructorsRes.error.message, "DB_ERROR");
  if (vehiclesRes.error) throw new AppError(500, vehiclesRes.error.message, "DB_ERROR");

  const learners = (learnersRes.data || []).map((row) => {
    const activeEnrollments = (row.enrollments || [])
      .filter((e) => e.status === "ACTIVE")
      .map((e) => ({
        id: e.id,
        course_name: e.course?.name || null,
        vehicle_kind: e.course?.vehicle_kind || null,
      }));
    const activeEnrollment = activeEnrollments[0] || null;
    return {
      id: row.id,
      full_name: row.user?.full_name || "Unknown",
      phone: row.user?.phone || "",
      pickup_address: row.pickup_address || "",
      needs_pickup: Boolean(row.needs_pickup),
      active_enrollment_id: activeEnrollment?.id || null,
      course_name: activeEnrollment?.course_name || null,
      active_enrollments: activeEnrollments,
    };
  });

  // Include ALL active teaching instructors (exclude pending-invite / deactivated accounts)
  const instructors = (instructorsRes.data || [])
    .filter(isActiveTeachingInstructor)
    .map((row) => ({
      id: row.id,
      full_name: row.user?.full_name || "Instructor",
      phone: row.user?.phone || "",
      gender: row.user?.gender || "OTHER",
      shift: row.shift,
      shift_label: formatShiftLabel(row.shift),
      can_teach_car: Boolean(row.can_teach_car),
      can_teach_scooter: Boolean(row.can_teach_scooter),
      is_on_leave: Boolean(row.is_on_leave),
      leave_note: row.leave_note || null,
    }))
    .sort((a, b) => {
      if (a.is_on_leave !== b.is_on_leave) return a.is_on_leave ? 1 : -1;
      return a.full_name.localeCompare(b.full_name);
    });

  return {
    lessons: lessonsRes.data || [],
    options: {
      learners,
      instructors,
      vehicles: vehiclesRes.data || [],
    },
  };
}

export async function createLessonSlot(data) {
  const startDate = parseIstDateTime(data.start_time);
  if (Number.isNaN(startDate.getTime())) {
    throw new AppError(400, "Invalid lesson start time.", "VALIDATION_ERROR");
  }

  const durationMins = Number(data.duration_mins || 45);
  if (!Number.isFinite(durationMins) || durationMins < 15 || durationMins > 240) {
    throw new AppError(400, "Duration must be between 15 and 240 minutes.", "VALIDATION_ERROR");
  }

  const endDate = new Date(startDate.getTime() + durationMins * 60 * 1000);
  const startIso = startDate.toISOString();
  const endIso = endDate.toISOString();

  // Verify instructor, vehicle, and learner existence + all scheduling rules.
  const { instructor, vehicle, learner } = await fetchAssignmentEntities({
    instructorId: data.instructor_id,
    vehicleId: data.vehicle_id,
    learnerId: data.learner_id,
  });

  const validation = validateLessonSlotConstraints({
    startTime: startIso,
    endTime: endIso,
    instructor,
    vehicle,
  });
  if (!validation.ok) {
    throw new AppError(validation.status, validation.message, validation.code);
  }

  // Prevent double-booking the same learner across overlapping slots.
  await assertNoLearnerOverlap({
    learnerId: data.learner_id,
    startIso,
    endIso,
  });

  // Auto-attach the active enrollment matching the selected vehicle kind (skip for TRIAL).
  let enrollmentId = data.enrollment_id || null;
  if (!enrollmentId && data.lesson_kind !== "TRIAL") {
    const activeRes = await supabase
      .from("enrollments")
      .select("id, course:courses(vehicle_kind)")
      .eq("learner_id", data.learner_id)
      .eq("status", "ACTIVE");

    if (activeRes.error) throw new AppError(500, activeRes.error.message, "DB_ERROR");
    const activeRows = activeRes.data || [];
    const matching = activeRows.find((e) => e.course?.vehicle_kind === vehicle.vehicle_kind);
    enrollmentId = matching?.id || activeRows[0]?.id || null;
  }

  const pickupAddress =
    data.pickup_address && String(data.pickup_address).trim() !== ""
      ? String(data.pickup_address).trim()
      : null;

  const insertRes = await supabase
    .from("lessons")
    .insert({
      enrollment_id: enrollmentId,
      learner_id: data.learner_id,
      instructor_id: data.instructor_id,
      vehicle_id: data.vehicle_id,
      lesson_kind: data.lesson_kind || "REGULAR",
      status: "SCHEDULED",
      start_time: startIso,
      end_time: endIso,
      duration_mins: validation.durationMins,
      pickup_required: Boolean(data.pickup_required),
      pickup_address: pickupAddress,
      is_extra_lesson: data.lesson_kind === "EXTRA",
    })
    .select(TIMETABLE_LESSON_SELECT)
    .single();

  if (insertRes.error) {
    if (insertRes.error.code === "23P01") {
      throw new AppError(
        409,
        "This instructor or vehicle is already booked during the selected time slot.",
        "BOOKING_CONFLICT"
      );
    }
    if (insertRes.error.code === "23503" || insertRes.error.code === "22P02") {
      throw new AppError(
        400,
        "Please select a valid learner, instructor, and vehicle.",
        "VALIDATION_ERROR"
      );
    }
    throw new AppError(500, insertRes.error.message, "DB_ERROR");
  }

  const targetUserIds = [learner?.user_id, instructor?.user_id].filter(Boolean);
  wsManager.broadcastEvent(
    "lesson.booked",
    {
      lesson_id: insertRes.data.id,
      instructor_id: insertRes.data.instructor_id,
      vehicle_id: insertRes.data.vehicle_id,
      learner_id: insertRes.data.learner_id,
    },
    {
      targetRoles: ["ADMIN", "STAFF"],
      targetUserIds,
    }
  );

  return insertRes.data;
}

export async function updateLessonStatus(lessonId, payload = {}) {
  const { data: existing, error: exErr } = await supabase
    .from("lessons")
    .select(
      "id, learner_id, instructor_id, vehicle_id, start_time, end_time, duration_mins, status"
    )
    .eq("id", lessonId)
    .maybeSingle();

  if (exErr) {
    if (exErr.code === "22P02") {
      throw new AppError(400, "Invalid lesson ID format.", "VALIDATION_ERROR");
    }
    throw new AppError(500, exErr.message, "DB_ERROR");
  }
  if (!existing) {
    throw new AppError(404, "Lesson not found.", "NOT_FOUND");
  }

  const nextStatus = payload.status || existing.status;
  const nextInstructorId = payload.instructor_id || existing.instructor_id;
  const nextVehicleId = payload.vehicle_id || existing.vehicle_id;
  const isReassigning =
    nextInstructorId !== existing.instructor_id ||
    nextVehicleId !== existing.vehicle_id ||
    Boolean(payload.start_time) ||
    Boolean(payload.duration_mins);

  let nextStartIso = existing.start_time;
  let nextEndIso = existing.end_time;
  let nextDurationMins = existing.duration_mins;

  if (payload.start_time) {
    const parsedStart = parseIstDateTime(payload.start_time);
    if (Number.isNaN(parsedStart.getTime())) {
      throw new AppError(400, "Invalid lesson start time.", "VALIDATION_ERROR");
    }
    nextStartIso = parsedStart.toISOString();
    nextDurationMins = Number(payload.duration_mins || existing.duration_mins || 45);
    nextEndIso = new Date(parsedStart.getTime() + nextDurationMins * 60 * 1000).toISOString();
  } else if (payload.duration_mins) {
    nextDurationMins = Number(payload.duration_mins);
    if (!Number.isFinite(nextDurationMins) || nextDurationMins < 15 || nextDurationMins > 240) {
      throw new AppError(400, "Duration must be between 15 and 240 minutes.", "VALIDATION_ERROR");
    }
    nextEndIso = new Date(
      new Date(existing.start_time).getTime() + nextDurationMins * 60 * 1000
    ).toISOString();
  }

  // Validate instructor, vehicle, shift, operating hours, and learner overlap when reassigning active lessons.
  if (isReassigning && (nextStatus === "SCHEDULED" || nextStatus === "IN_PROGRESS")) {
    const { instructor, vehicle } = await fetchAssignmentEntities({
      instructorId: nextInstructorId,
      vehicleId: nextVehicleId,
    });

    const validation = validateLessonSlotConstraints({
      startTime: nextStartIso,
      endTime: nextEndIso,
      instructor,
      vehicle,
    });
    if (!validation.ok) {
      throw new AppError(validation.status, validation.message, validation.code);
    }

    nextDurationMins = validation.durationMins;

    await assertNoLearnerOverlap({
      learnerId: existing.learner_id,
      startIso: nextStartIso,
      endIso: nextEndIso,
      excludeLessonId: existing.id,
    });
  }

  const updates = {
    status: nextStatus,
    instructor_id: nextInstructorId,
    vehicle_id: nextVehicleId,
    start_time: nextStartIso,
    end_time: nextEndIso,
    duration_mins: nextDurationMins,
    updated_at: new Date().toISOString(),
  };

  if (nextStatus === "CANCELLED" || nextStatus === "LATE_CANCELLED") {
    updates.cancelled_at = new Date().toISOString();
    updates.cancellation_reason =
      payload.cancellation_reason && String(payload.cancellation_reason).trim() !== ""
        ? String(payload.cancellation_reason).trim()
        : null;
  }

  const result = await supabase
    .from("lessons")
    .update(updates)
    .eq("id", lessonId)
    .select(TIMETABLE_LESSON_SELECT)
    .maybeSingle();

  if (result.error) {
    if (result.error.code === "23P01") {
      throw new AppError(
        409,
        "This instructor or vehicle is already booked during the selected time slot.",
        "BOOKING_CONFLICT"
      );
    }
    if (result.error.code === "22P02") {
      throw new AppError(400, "Invalid lesson or assignment ID format.", "VALIDATION_ERROR");
    }
    throw new AppError(500, result.error.message, "DB_ERROR");
  }

  if (!result.data) {
    throw new AppError(404, "Lesson not found.", "NOT_FOUND");
  }

  const eventName =
    nextStatus === "CANCELLED" || nextStatus === "LATE_CANCELLED"
      ? "lesson.cancelled"
      : nextStatus === "COMPLETED"
        ? "lesson.completed"
        : "lesson.rescheduled";

  wsManager.broadcastEvent(
    eventName,
    {
      lesson_id: result.data.id,
      status: result.data.status,
      instructor_id: result.data.instructor_id,
      vehicle_id: result.data.vehicle_id,
    },
    {
      targetRoles: ["ADMIN", "STAFF"],
      targetUserIds: [result.data.instructor?.user_id].filter(Boolean),
    }
  );

  return result.data;
}

// ============================================================================
// 7. LICENCE TRACKING MODULE (List & Update LLR/DL Status and Dates)
// ============================================================================
export async function getLicenceApplications({ stage = "" } = {}) {
  let query = supabase
    .from("licence_applications")
    .select(
      `
      id, learner_id, enrollment_id, stage, rto_office,
      ll_application_no, ll_number, ll_issue_date, dl_eligible_date,
      ll_expiry_date, dl_test_date, test_vehicle_id, dl_number,
      attempt_count, notes, created_at, updated_at,
      learner:learners(id, has_existing_ll, kyc_verified, user:users!learners_user_id_fkey(id, full_name, phone, email)),
      enrollment:enrollments(id, status, course:courses(name, code)),
      test_vehicle:vehicles(id, code, model_name, registration_no)
      `
    )
    .order("updated_at", { ascending: false });

  if (stage !== "" && stage !== "ALL") {
    query = query.eq("stage", stage);
  }

  const [licencesRes, vehiclesRes] = await Promise.all([
    query,
    supabase
      .from("vehicles")
      .select("id, code, model_name, registration_no, vehicle_kind")
      .order("code", { ascending: true }),
  ]);

  if (licencesRes.error) throw new AppError(500, licencesRes.error.message, "DB_ERROR");
  if (vehiclesRes.error) throw new AppError(500, vehiclesRes.error.message, "DB_ERROR");

  return {
    licences: licencesRes.data || [],
    vehicles: vehiclesRes.data || [],
  };
}

export async function updateLicenceApplication(id, data = {}) {
  const updates = {};

  if (Object.prototype.hasOwnProperty.call(data, "stage")) {
    updates.stage = data.stage;
  }
  if (Object.prototype.hasOwnProperty.call(data, "rto_office")) {
    const cleanOffice = String(data.rto_office || "").trim();
    if (cleanOffice !== "") {
      updates.rto_office = cleanOffice;
    }
  }
  if (Object.prototype.hasOwnProperty.call(data, "ll_application_no")) {
    updates.ll_application_no =
      data.ll_application_no && String(data.ll_application_no).trim() !== ""
        ? String(data.ll_application_no).trim()
        : null;
  }
  if (Object.prototype.hasOwnProperty.call(data, "ll_number")) {
    updates.ll_number =
      data.ll_number && String(data.ll_number).trim() !== ""
        ? String(data.ll_number).trim()
        : null;
  }
  if (Object.prototype.hasOwnProperty.call(data, "ll_issue_date")) {
    if (data.ll_issue_date && String(data.ll_issue_date).trim() !== "") {
      const issueDate = String(data.ll_issue_date).trim();
      updates.ll_issue_date = issueDate;
      // Auto-calculate 30-day DL eligibility and 6-month LL expiry dates.
      const computed = computeLicenceDates(issueDate);
      updates.dl_eligible_date = computed.dl_eligible_date;
      updates.ll_expiry_date = computed.ll_expiry_date;
    } else {
      updates.ll_issue_date = null;
      updates.dl_eligible_date = null;
      updates.ll_expiry_date = null;
    }
  }
  if (Object.prototype.hasOwnProperty.call(data, "dl_eligible_date")) {
    updates.dl_eligible_date =
      data.dl_eligible_date && String(data.dl_eligible_date).trim() !== ""
        ? String(data.dl_eligible_date).trim()
        : null;
  }
  if (Object.prototype.hasOwnProperty.call(data, "ll_expiry_date")) {
    updates.ll_expiry_date =
      data.ll_expiry_date && String(data.ll_expiry_date).trim() !== ""
        ? String(data.ll_expiry_date).trim()
        : null;
  }
  if (Object.prototype.hasOwnProperty.call(data, "dl_test_date")) {
    updates.dl_test_date =
      data.dl_test_date && String(data.dl_test_date).trim() !== ""
        ? new Date(data.dl_test_date).toISOString()
        : null;
  }
  if (Object.prototype.hasOwnProperty.call(data, "test_vehicle_id")) {
    updates.test_vehicle_id =
      data.test_vehicle_id && String(data.test_vehicle_id).trim() !== ""
        ? String(data.test_vehicle_id).trim()
        : null;
  }
  if (Object.prototype.hasOwnProperty.call(data, "dl_number")) {
    updates.dl_number =
      data.dl_number && String(data.dl_number).trim() !== ""
        ? String(data.dl_number).trim()
        : null;
  }
  if (Object.prototype.hasOwnProperty.call(data, "attempt_count")) {
    updates.attempt_count = Number(data.attempt_count);
  }
  if (Object.prototype.hasOwnProperty.call(data, "notes")) {
    updates.notes =
      data.notes && String(data.notes).trim() !== "" ? String(data.notes).trim() : null;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError(400, "No valid licence fields provided to update.", "VALIDATION_ERROR");
  }

  updates.updated_at = new Date().toISOString();

  const result = await supabase
    .from("licence_applications")
    .update(updates)
    .eq("id", id)
    .select(
      `
      id, learner_id, enrollment_id, stage, rto_office,
      ll_application_no, ll_number, ll_issue_date, dl_eligible_date,
      ll_expiry_date, dl_test_date, test_vehicle_id, dl_number,
      attempt_count, notes, created_at, updated_at,
      learner:learners(id, has_existing_ll, kyc_verified, user:users!learners_user_id_fkey(id, full_name, phone, email)),
      enrollment:enrollments(id, status, course:courses(name, code)),
      test_vehicle:vehicles(id, code, model_name, registration_no)
      `
    )
    .maybeSingle();

  if (result.error) {
    if (result.error.code === "22P02" || result.error.code === "23503") {
      throw new AppError(400, "Invalid licence application ID or vehicle ID.", "VALIDATION_ERROR");
    }
    throw new AppError(500, result.error.message, "DB_ERROR");
  }

  if (!result.data) {
    throw new AppError(404, "Licence application not found.", "NOT_FOUND");
  }

  return result.data;
}

// ============================================================================
// 8. PAYMENTS MODULE (List Invoices/Payments & Record New Payment)
// ============================================================================
export async function getPaymentsOverview({ learner_id = "", status = "" } = {}) {
  let invoicesQuery = supabase
    .from("invoices")
    .select(
      `
      id, invoice_number, learner_id, enrollment_id,
      school_fee, cgst_amount, sgst_amount, govt_rto_fee,
      total_amount, amount_paid, balance_due, status, due_date, created_at, updated_at,
      learner:learners(id, user:users!learners_user_id_fkey(id, full_name, phone, email)),
      enrollment:enrollments(id, status, course:courses(name, code)),
      payments(id, invoice_id, amount, method, reference_no, received_by_user_id, paid_at)
      `
    )
    .order("created_at", { ascending: false });

  if (learner_id !== "") {
    invoicesQuery = invoicesQuery.eq("learner_id", learner_id);
  }
  if (status !== "" && status !== "ALL") {
    invoicesQuery = invoicesQuery.eq("status", status);
  }

  const [invoicesRes, learnersRes] = await Promise.all([
    invoicesQuery,
    supabase
      .from("learners")
      .select("id, user:users!learners_user_id_fkey(full_name, phone)")
      .order("created_at", { ascending: false }),
  ]);

  if (invoicesRes.error) {
    if (invoicesRes.error.code === "22P02") {
      throw new AppError(400, "Invalid learner ID filter.", "VALIDATION_ERROR");
    }
    throw new AppError(500, invoicesRes.error.message, "DB_ERROR");
  }
  if (learnersRes.error) throw new AppError(500, learnersRes.error.message, "DB_ERROR");

  const invoices = invoicesRes.data || [];

  // Flatten payment receipts from the returned invoices, newest first.
  const payments = invoices
    .flatMap((invoice) =>
      (invoice.payments || []).map((payment) => ({
        ...payment,
        invoice_number: invoice.invoice_number,
        learner_name: invoice.learner?.user?.full_name || "Unknown",
        learner_phone: invoice.learner?.user?.phone || "",
      }))
    )
    .sort((a, b) => new Date(b.paid_at).getTime() - new Date(a.paid_at).getTime());

  const learners = (learnersRes.data || []).map((row) => ({
    id: row.id,
    full_name: row.user?.full_name || "Unknown",
    phone: row.user?.phone || "",
  }));

  return {
    invoices,
    payments,
    learners,
  };
}

export async function recordPayment({ invoice_id, amount, method, reference_no }, staffUserId) {
  const invoiceRes = await supabase
    .from("invoices")
    .select("*")
    .eq("id", invoice_id)
    .maybeSingle();

  if (invoiceRes.error) {
    if (invoiceRes.error.code === "22P02") {
      throw new AppError(400, "Invalid invoice ID format.", "VALIDATION_ERROR");
    }
    throw new AppError(500, invoiceRes.error.message, "DB_ERROR");
  }

  const invoice = invoiceRes.data;
  if (!invoice) {
    throw new AppError(404, "Invoice not found.", "NOT_FOUND");
  }

  const numericAmount = Number(amount);
  const currentBalance = Number(invoice.balance_due);
  if (currentBalance <= 0 || invoice.status === "PAID") {
    throw new AppError(409, "This invoice is already fully paid.", "ALREADY_PAID");
  }
  if (numericAmount > currentBalance + 0.01) {
    throw new AppError(
      400,
      `Payment amount cannot exceed remaining balance of ₹${currentBalance.toFixed(2)}.`,
      "VALIDATION_ERROR"
    );
  }

  const uniqueRef = await assertUniquePaymentReference(reference_no);

  const paymentInsert = await supabase
    .from("payments")
    .insert({
      invoice_id,
      amount: Number(numericAmount.toFixed(2)),
      method,
      reference_no: uniqueRef,
      received_by_user_id: staffUserId || null,
    })
    .select("*")
    .single();

  if (paymentInsert.error) {
    if (paymentInsert.error.code === "23505") {
      throw new AppError(
        409,
        "That payment reference / UTR number is already recorded.",
        "DUPLICATE_PAYMENT_REF"
      );
    }
    throw new AppError(500, paymentInsert.error.message, "DB_ERROR");
  }

  const newAmountPaid = Number((Number(invoice.amount_paid) + numericAmount).toFixed(2));
  const rawBalance = Number(invoice.total_amount) - newAmountPaid;
  const newBalanceDue = rawBalance <= 0.01 ? 0 : Number(rawBalance.toFixed(2));
  const newStatus = newBalanceDue === 0 ? "PAID" : "PARTIAL";

  const invoiceUpdate = await supabase
    .from("invoices")
    .update({
      amount_paid: newAmountPaid,
      balance_due: newBalanceDue,
      status: newStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", invoice.id)
    .select(
      `
      id, invoice_number, learner_id, enrollment_id,
      school_fee, cgst_amount, sgst_amount, govt_rto_fee,
      total_amount, amount_paid, balance_due, status, due_date, created_at, updated_at,
      learner:learners(id, parent_user_id, user:users!learners_user_id_fkey(id, full_name, phone, email)),
      enrollment:enrollments(id, status, course:courses(name, code)),
      payments(id, invoice_id, amount, method, reference_no, received_by_user_id, paid_at)
      `
    )
    .single();

  if (invoiceUpdate.error) {
    // Roll back the payment insert so revenue and invoice balance stay in sync.
    await supabase.from("payments").delete().eq("id", paymentInsert.data.id);
    throw new AppError(500, invoiceUpdate.error.message, "DB_ERROR");
  }

  const audience = [
    invoiceUpdate.data.learner?.user?.id,
    invoiceUpdate.data.learner?.parent_user_id,
  ].filter(Boolean);

  if (audience.length > 0) {
    await supabase.from("notifications").insert(
      audience.map((user_id) => ({
        user_id,
        title: `Payment Received (${invoiceUpdate.data.invoice_number})`,
        message: `Received ₹${numericAmount.toFixed(2)} via ${method}. Remaining balance: ₹${newBalanceDue.toFixed(2)}.`,
        category: "PAYMENT",
      }))
    );
  }

  wsManager.broadcastEvent(
    "payment.recorded",
    {
      invoice_id: invoice.id,
      invoice_number: invoiceUpdate.data.invoice_number,
      amount: numericAmount,
      amount_paid: newAmountPaid,
      balance_due: newBalanceDue,
      status: newStatus,
    },
    { targetRoles: ["ADMIN", "STAFF"], targetUserIds: audience }
  );

  return {
    payment: paymentInsert.data,
    invoice: invoiceUpdate.data,
  };
}

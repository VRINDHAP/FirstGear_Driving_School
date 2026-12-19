// Vrindha (Staff / Tutor Desk) — Supabase queries & business logic.
// This file talks directly to our Supabase PostgreSQL database.
import bcrypt from "bcryptjs";
import { supabase } from "../../config/supabase.js";
import { AppError } from "../../utils/response.js";

// Existing dashboard summary function (counts for the Staff Dashboard page).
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

  // Build the exact row object using column names from database/schema.sql.
  const newRow = {
    full_name: cleanName,
    phone: cleanPhone,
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
          gender: "OTHER",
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

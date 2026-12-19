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

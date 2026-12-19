// Vrindha (Staff / Tutor Desk) — Express controllers.
// Controllers receive the HTTP request (req), validate inputs, call the service,
// and send back the HTTP response (res).
import { AppError, sendSuccess } from "../../utils/response.js";
import {
  convertEnquiryToLearner,
  createEnquiry,
  getAllEnquiries,
  getDashboardSummary,
} from "./staff.service.js";

// Allowed enum values from database/schema.sql.
const ALLOWED_SOURCES = ["CALL", "WALK_IN", "WHATSAPP", "WEBSITE"];
const ALLOWED_VEHICLE_KINDS = ["CAR", "SCOOTER"];

// GET /api/v1/staff/dashboard
export async function dashboard(_req, res, next) {
  try {
    const data = await getDashboardSummary();
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

// GET /api/v1/staff/enquiries
// Returns all enquiries ordered from newest to oldest.
export async function listEnquiries(_req, res, next) {
  try {
    const enquiries = await getAllEnquiries();
    return sendSuccess(res, enquiries, "Enquiries fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// POST /api/v1/staff/enquiries
// Saves a new enquiry after checking required fields.
// Expected JSON body (matches database/schema.sql columns):
//   { full_name, phone, source, vehicle_kind, pickup_address, notes }
export async function addEnquiry(req, res, next) {
  try {
    const body = req.body || {};

    // Read fields sent from the frontend form.
    const fullName = String(body.full_name || "").trim();
    const phone = String(body.phone || "").trim();
    const rawSource = String(body.source || "CALL").trim().toUpperCase();
    const source = rawSource.replaceAll("-", "_").replaceAll(" ", "_");
    const vehicleKind = String(body.vehicle_kind || "CAR").trim().toUpperCase();
    const pickupAddress = String(body.pickup_address || "").trim();
    const notes = String(body.notes || "").trim();

    // Simple if-checks for required fields.
    if (fullName === "") {
      throw new AppError(400, "Name is required.", "VALIDATION_ERROR");
    }

    if (phone === "") {
      throw new AppError(400, "Phone number is required.", "VALIDATION_ERROR");
    }

    // Check that source matches one of the allowed database values.
    if (!ALLOWED_SOURCES.includes(source)) {
      throw new AppError(
        400,
        "Source must be CALL, WALK_IN, WHATSAPP, or WEBSITE.",
        "VALIDATION_ERROR"
      );
    }

    // Check that vehicle_kind matches one of the allowed database values.
    if (!ALLOWED_VEHICLE_KINDS.includes(vehicleKind)) {
      throw new AppError(
        400,
        "Vehicle type must be CAR or SCOOTER.",
        "VALIDATION_ERROR"
      );
    }

    // Get the logged-in staff member's user ID from the auth middleware.
    const staffUserId = req.user ? req.user.id : null;

    // Call the service function to insert the enquiry into Supabase.
    const newEnquiry = await createEnquiry(
      {
        full_name: fullName,
        phone: phone,
        source: source,
        vehicle_kind: vehicleKind,
        pickup_address: pickupAddress,
        notes: notes,
      },
      staffUserId
    );

    // Send HTTP 201 (Created) with the saved enquiry.
    return sendSuccess(res, newEnquiry, "Enquiry created successfully", 201);
  } catch (err) {
    return next(err);
  }
}

// POST /api/v1/staff/enquiries/:id/convert
// Converts an existing enquiry into a learner and updates status to CONVERTED.
export async function convertEnquiry(req, res, next) {
  try {
    // Read the enquiry ID from the URL path (:id).
    const enquiryId = req.params.id;

    if (!enquiryId) {
      throw new AppError(400, "Enquiry ID is required.", "VALIDATION_ERROR");
    }

    const result = await convertEnquiryToLearner(enquiryId);
    return sendSuccess(res, result, "Enquiry converted to learner successfully", 201);
  } catch (err) {
    return next(err);
  }
}

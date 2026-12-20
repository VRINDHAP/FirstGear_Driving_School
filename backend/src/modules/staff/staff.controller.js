// Vrindha (Staff / Tutor Desk) — Express controllers.
// Controllers receive the HTTP request (req), validate inputs, call the service,
// and send back the HTTP response (res).
import { AppError, sendSuccess } from "../../utils/response.js";
import {
  convertEnquiryToLearner,
  createAdmission,
  createEnquiry,
  createLessonSlot,
  getAdmissionsOverview,
  getAllEnquiries,
  getAllLearners,
  getDashboardSummary,
  getLearnerById,
  getLicenceApplications,
  getPaymentsOverview,
  getTimetable,
  recordPayment,
  updateAdmissionStatus,
  updateLearner,
  updateLessonStatus,
  updateLicenceApplication,
} from "./staff.service.js";

// Allowed enum values from database/schema.sql.
const ALLOWED_SOURCES = ["CALL", "WALK_IN", "WHATSAPP", "WEBSITE"];
const ALLOWED_VEHICLE_KINDS = ["CAR", "SCOOTER"];
const ALLOWED_GENDERS = ["MALE", "FEMALE", "OTHER"];

// Strict calendar date validator (rejects impossible dates like 2026-02-30 or 2025-13-45).
function isValidCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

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
//   { full_name, phone, email, gender, source, vehicle_kind, pickup_address, notes }
export async function addEnquiry(req, res, next) {
  try {
    const body = req.body || {};

    // Read fields sent from the frontend form.
    const fullName = String(body.full_name || "").trim();
    const phone = String(body.phone || "").trim();
    const email = String(body.email || "").trim().toLowerCase();
    const gender = String(body.gender || "OTHER").trim().toUpperCase();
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

    if (email !== "" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new AppError(400, "Please enter a valid email address.", "VALIDATION_ERROR");
    }

    // Check that gender matches one of the allowed database values.
    if (!ALLOWED_GENDERS.includes(gender)) {
      throw new AppError(
        400,
        "Gender must be MALE, FEMALE, or OTHER.",
        "VALIDATION_ERROR"
      );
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
        email: email,
        gender: gender,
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

// ============================================================================
// LEARNERS HANDLERS
// ============================================================================
const ALLOWED_LEARNER_STATUS_FILTERS = [
  "",
  "ALL",
  "ACTIVE",
  "COMPLETED",
  "PAUSED",
  "CANCELLED",
  "NOT_ENROLLED",
  "KYC_VERIFIED",
  "VERIFIED",
  "KYC_PENDING",
  "PENDING",
];

// GET /api/v1/staff/learners
// Supports optional ?search=... (name/phone) and ?status=... query params.
export async function listLearners(req, res, next) {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const rawStatus =
      typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";

    if (!ALLOWED_LEARNER_STATUS_FILTERS.includes(rawStatus)) {
      throw new AppError(
        400,
        "Invalid status filter. Use ALL, ACTIVE, COMPLETED, PAUSED, CANCELLED, NOT_ENROLLED, KYC_VERIFIED, or KYC_PENDING.",
        "VALIDATION_ERROR"
      );
    }

    const learners = await getAllLearners({ search, status: rawStatus });
    return sendSuccess(res, learners, "Learners fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// GET /api/v1/staff/learners/:id
// Returns a single learner profile with linked details.
export async function getLearner(req, res, next) {
  try {
    const learnerId = req.params.id;
    if (!learnerId) {
      throw new AppError(400, "Learner ID is required.", "VALIDATION_ERROR");
    }

    const learner = await getLearnerById(learnerId);
    return sendSuccess(res, learner, "Learner fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// PATCH /api/v1/staff/learners/:id
// Updates editable learner columns from database/schema.sql.
export async function editLearner(req, res, next) {
  try {
    const learnerId = req.params.id;
    if (!learnerId) {
      throw new AppError(400, "Learner ID is required.", "VALIDATION_ERROR");
    }

    const body = req.body || {};
    const payload = {};

    if (Object.prototype.hasOwnProperty.call(body, "date_of_birth")) {
      if (body.date_of_birth !== null && body.date_of_birth !== "") {
        const dob = String(body.date_of_birth).trim();
        if (!isValidCalendarDate(dob)) {
          throw new AppError(
            400,
            "Date of birth must be a valid calendar date in YYYY-MM-DD format.",
            "VALIDATION_ERROR"
          );
        }
        payload.date_of_birth = dob;
      } else {
        payload.date_of_birth = null;
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "address")) {
      payload.address = body.address;
    }

    if (Object.prototype.hasOwnProperty.call(body, "pickup_address")) {
      payload.pickup_address = body.pickup_address;
    }

    const booleanFields = [
      "needs_pickup",
      "prefers_female_instructor",
      "has_existing_ll",
      "kyc_verified",
    ];
    for (const field of booleanFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        if (typeof body[field] !== "boolean") {
          throw new AppError(
            400,
            `${field} must be a boolean.`,
            "VALIDATION_ERROR"
          );
        }
        payload[field] = body[field];
      }
    }

    const updated = await updateLearner(learnerId, payload);
    return sendSuccess(res, updated, "Learner updated successfully");
  } catch (err) {
    return next(err);
  }
}

// ============================================================================
// ADMISSIONS HANDLERS
// ============================================================================
const ALLOWED_ENROLLMENT_STATUSES = ["ACTIVE", "COMPLETED", "PAUSED", "CANCELLED"];

// GET /api/v1/staff/admissions
export async function listAdmissions(_req, res, next) {
  try {
    const data = await getAdmissionsOverview();
    return sendSuccess(res, data, "Admissions fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// POST /api/v1/staff/admissions
// Confirms a learner's course admission (creates enrollment + GST invoice).
export async function addAdmission(req, res, next) {
  try {
    const body = req.body || {};
    const learnerId = String(body.learner_id || "").trim();
    const courseId = String(body.course_id || "").trim();
    const startDate = body.start_date ? String(body.start_date).trim() : "";

    if (learnerId === "") {
      throw new AppError(400, "Learner is required.", "VALIDATION_ERROR");
    }
    if (courseId === "") {
      throw new AppError(400, "Course is required.", "VALIDATION_ERROR");
    }
    if (startDate !== "" && !isValidCalendarDate(startDate)) {
      throw new AppError(
        400,
        "Start date must be a valid calendar date in YYYY-MM-DD format.",
        "VALIDATION_ERROR"
      );
    }

    const createInvoice =
      Object.prototype.hasOwnProperty.call(body, "create_invoice")
        ? Boolean(body.create_invoice)
        : true;

    const result = await createAdmission({
      learner_id: learnerId,
      course_id: courseId,
      start_date: startDate || undefined,
      create_invoice: createInvoice,
    });

    return sendSuccess(res, result, "Admission confirmed successfully", 201);
  } catch (err) {
    return next(err);
  }
}

// PATCH /api/v1/staff/admissions/:id
// Updates an existing enrollment's status (ACTIVE, COMPLETED, PAUSED, CANCELLED).
export async function editAdmission(req, res, next) {
  try {
    const enrollmentId = req.params.id;
    const body = req.body || {};
    const status = String(body.status || "").trim().toUpperCase();

    if (!enrollmentId) {
      throw new AppError(400, "Admission ID is required.", "VALIDATION_ERROR");
    }
    if (!ALLOWED_ENROLLMENT_STATUSES.includes(status)) {
      throw new AppError(
        400,
        "Status must be ACTIVE, COMPLETED, PAUSED, or CANCELLED.",
        "VALIDATION_ERROR"
      );
    }

    const updated = await updateAdmissionStatus(enrollmentId, status);
    return sendSuccess(res, updated, "Admission status updated successfully");
  } catch (err) {
    return next(err);
  }
}

// ============================================================================
// TIMETABLE HANDLERS
// ============================================================================
const ALLOWED_LESSON_KINDS = [
  "REGULAR",
  "TRIAL",
  "SIMULATOR",
  "THEORY",
  "EXTRA",
  "REFRESHER",
  "RTO_TEST",
];
const ALLOWED_LESSON_STATUSES = [
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "LATE_CANCELLED",
  "NO_SHOW",
];

// GET /api/v1/staff/timetable
// Supports optional ?date=YYYY-MM-DD, ?status=..., ?instructor_id=..., ?vehicle_id=...
export async function listTimetable(req, res, next) {
  try {
    const date = typeof req.query.date === "string" ? req.query.date.trim() : "";
    const status =
      typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";
    const instructorId =
      typeof req.query.instructor_id === "string" ? req.query.instructor_id.trim() : "";
    const vehicleId =
      typeof req.query.vehicle_id === "string" ? req.query.vehicle_id.trim() : "";

    if (date !== "" && !isValidCalendarDate(date)) {
      throw new AppError(
        400,
        "Date filter must be a valid calendar date in YYYY-MM-DD format.",
        "VALIDATION_ERROR"
      );
    }
    if (status !== "" && status !== "ALL" && !ALLOWED_LESSON_STATUSES.includes(status)) {
      throw new AppError(400, "Invalid lesson status filter.", "VALIDATION_ERROR");
    }

    const data = await getTimetable({
      date,
      status,
      instructor_id: instructorId,
      vehicle_id: vehicleId,
    });
    return sendSuccess(res, data, "Timetable fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// POST /api/v1/staff/timetable
export async function addLesson(req, res, next) {
  try {
    const body = req.body || {};
    const learnerId = String(body.learner_id || "").trim();
    const instructorId = String(body.instructor_id || "").trim();
    const vehicleId = String(body.vehicle_id || "").trim();
    const startTime = String(body.start_time || "").trim();
    const lessonKind = String(body.lesson_kind || "REGULAR").trim().toUpperCase();

    if (learnerId === "") {
      throw new AppError(400, "Learner is required.", "VALIDATION_ERROR");
    }
    if (instructorId === "") {
      throw new AppError(400, "Instructor is required.", "VALIDATION_ERROR");
    }
    if (vehicleId === "") {
      throw new AppError(400, "Vehicle is required.", "VALIDATION_ERROR");
    }
    if (startTime === "") {
      throw new AppError(400, "Start time is required.", "VALIDATION_ERROR");
    }
    if (!ALLOWED_LESSON_KINDS.includes(lessonKind)) {
      throw new AppError(400, "Invalid lesson type.", "VALIDATION_ERROR");
    }

    const lesson = await createLessonSlot({
      learner_id: learnerId,
      instructor_id: instructorId,
      vehicle_id: vehicleId,
      enrollment_id: body.enrollment_id || null,
      start_time: startTime,
      duration_mins: body.duration_mins ? Number(body.duration_mins) : 45,
      lesson_kind: lessonKind,
      pickup_required: Boolean(body.pickup_required),
      pickup_address: body.pickup_address || "",
    });

    return sendSuccess(res, lesson, "Lesson scheduled successfully", 201);
  } catch (err) {
    return next(err);
  }
}

// PATCH /api/v1/staff/timetable/:id
// Supports updating status, cancellation reason, reassigning instructor/vehicle, or rescheduling.
export async function editLesson(req, res, next) {
  try {
    const lessonId = req.params.id;
    const body = req.body || {};

    if (!lessonId) {
      throw new AppError(400, "Lesson ID is required.", "VALIDATION_ERROR");
    }

    const payload = {};

    if (Object.prototype.hasOwnProperty.call(body, "status")) {
      const status = String(body.status || "").trim().toUpperCase();
      if (!ALLOWED_LESSON_STATUSES.includes(status)) {
        throw new AppError(400, "Invalid lesson status.", "VALIDATION_ERROR");
      }
      payload.status = status;
    }

    if (Object.prototype.hasOwnProperty.call(body, "cancellation_reason")) {
      payload.cancellation_reason = body.cancellation_reason || "";
    }

    if (Object.prototype.hasOwnProperty.call(body, "instructor_id")) {
      const val = String(body.instructor_id || "").trim();
      if (val === "") {
        throw new AppError(400, "Instructor ID cannot be empty.", "VALIDATION_ERROR");
      }
      payload.instructor_id = val;
    }

    if (Object.prototype.hasOwnProperty.call(body, "vehicle_id")) {
      const val = String(body.vehicle_id || "").trim();
      if (val === "") {
        throw new AppError(400, "Vehicle ID cannot be empty.", "VALIDATION_ERROR");
      }
      payload.vehicle_id = val;
    }

    if (Object.prototype.hasOwnProperty.call(body, "lesson_kind")) {
      const kind = String(body.lesson_kind || "").trim().toUpperCase();
      if (!ALLOWED_LESSON_KINDS.includes(kind)) {
        throw new AppError(400, "Invalid lesson type.", "VALIDATION_ERROR");
      }
      payload.lesson_kind = kind;
    }

    if (Object.prototype.hasOwnProperty.call(body, "start_time")) {
      payload.start_time = String(body.start_time || "").trim();
    }

    if (Object.prototype.hasOwnProperty.call(body, "duration_mins")) {
      payload.duration_mins = Number(body.duration_mins);
    }

    if (Object.prototype.hasOwnProperty.call(body, "pickup_required")) {
      payload.pickup_required = Boolean(body.pickup_required);
    }

    if (Object.prototype.hasOwnProperty.call(body, "pickup_address")) {
      payload.pickup_address = body.pickup_address || "";
    }

    if (Object.keys(payload).length === 0) {
      throw new AppError(400, "No valid lesson fields provided to update.", "VALIDATION_ERROR");
    }

    const updated = await updateLessonStatus(lessonId, payload);

    return sendSuccess(res, updated, "Lesson updated successfully");
  } catch (err) {
    return next(err);
  }
}

// ============================================================================
// LICENCE TRACKING HANDLERS
// ============================================================================
const ALLOWED_LICENCE_STAGES = [
  "DOCUMENTS_PENDING",
  "DOCUMENTS_COLLECTED",
  "LL_APPLIED",
  "LL_TEST_SCHEDULED",
  "LL_ISSUED",
  "DL_ELIGIBLE",
  "DL_TEST_BOOKED",
  "DL_PASSED",
  "DL_FAILED",
];

// GET /api/v1/staff/licence-tracking
export async function listLicenceTracking(req, res, next) {
  try {
    const stage =
      typeof req.query.stage === "string" ? req.query.stage.trim().toUpperCase() : "";

    if (stage !== "" && stage !== "ALL" && !ALLOWED_LICENCE_STAGES.includes(stage)) {
      throw new AppError(400, "Invalid licence stage filter.", "VALIDATION_ERROR");
    }

    const data = await getLicenceApplications({ stage });
    return sendSuccess(res, data, "Licence applications fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// PATCH /api/v1/staff/licence-tracking/:id
export async function editLicenceTracking(req, res, next) {
  try {
    const licenceId = req.params.id;
    if (!licenceId) {
      throw new AppError(400, "Licence application ID is required.", "VALIDATION_ERROR");
    }

    const body = req.body || {};
    const payload = {};

    if (Object.prototype.hasOwnProperty.call(body, "stage")) {
      const stage = String(body.stage || "").trim().toUpperCase();
      if (!ALLOWED_LICENCE_STAGES.includes(stage)) {
        throw new AppError(400, "Invalid licence stage.", "VALIDATION_ERROR");
      }
      payload.stage = stage;
    }

    const dateFields = ["ll_issue_date", "dl_eligible_date", "ll_expiry_date"];
    for (const field of dateFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        if (body[field] !== null && body[field] !== "") {
          const val = String(body[field]).trim();
          if (!isValidCalendarDate(val)) {
            throw new AppError(
              400,
              `${field} must be a valid calendar date in YYYY-MM-DD format.`,
              "VALIDATION_ERROR"
            );
          }
          payload[field] = val;
        } else {
          payload[field] = null;
        }
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "dl_test_date")) {
      if (body.dl_test_date !== null && body.dl_test_date !== "") {
        const parsed = new Date(body.dl_test_date);
        if (Number.isNaN(parsed.getTime())) {
          throw new AppError(400, "Invalid dl_test_date.", "VALIDATION_ERROR");
        }
        payload.dl_test_date = body.dl_test_date;
      } else {
        payload.dl_test_date = null;
      }
    }

    if (Object.prototype.hasOwnProperty.call(body, "attempt_count")) {
      const count = Number(body.attempt_count);
      if (!Number.isInteger(count) || count < 0) {
        throw new AppError(
          400,
          "attempt_count must be a non-negative integer.",
          "VALIDATION_ERROR"
        );
      }
      payload.attempt_count = count;
    }

    const textFields = [
      "rto_office",
      "ll_application_no",
      "ll_number",
      "test_vehicle_id",
      "dl_number",
      "notes",
    ];
    for (const field of textFields) {
      if (Object.prototype.hasOwnProperty.call(body, field)) {
        payload[field] = body[field];
      }
    }

    const updated = await updateLicenceApplication(licenceId, payload);
    return sendSuccess(res, updated, "Licence application updated successfully");
  } catch (err) {
    return next(err);
  }
}

// ============================================================================
// PAYMENTS HANDLERS
// ============================================================================
const ALLOWED_INVOICE_STATUSES = ["UNPAID", "PARTIAL", "PAID"];
const ALLOWED_PAYMENT_METHODS = ["CASH", "CARD", "UPI"];

// GET /api/v1/staff/payments
// Supports optional ?learner_id=... and ?status=UNPAID|PARTIAL|PAID
export async function listPayments(req, res, next) {
  try {
    const learnerId =
      typeof req.query.learner_id === "string" ? req.query.learner_id.trim() : "";
    const status =
      typeof req.query.status === "string" ? req.query.status.trim().toUpperCase() : "";

    if (status !== "" && status !== "ALL" && !ALLOWED_INVOICE_STATUSES.includes(status)) {
      throw new AppError(
        400,
        "Status filter must be ALL, UNPAID, PARTIAL, or PAID.",
        "VALIDATION_ERROR"
      );
    }

    const data = await getPaymentsOverview({ learner_id: learnerId, status });
    return sendSuccess(res, data, "Payments fetched successfully");
  } catch (err) {
    return next(err);
  }
}

// POST /api/v1/staff/payments
export async function addPayment(req, res, next) {
  try {
    const body = req.body || {};
    const invoiceId = String(body.invoice_id || "").trim();
    const amount = Number(body.amount);
    const method = String(body.method || "").trim().toUpperCase();
    const referenceNo = body.reference_no ? String(body.reference_no).trim() : "";

    if (invoiceId === "") {
      throw new AppError(400, "Invoice is required.", "VALIDATION_ERROR");
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError(400, "Payment amount must be greater than 0.", "VALIDATION_ERROR");
    }
    if (!ALLOWED_PAYMENT_METHODS.includes(method)) {
      throw new AppError(
        400,
        "Payment method must be CASH, CARD, or UPI.",
        "VALIDATION_ERROR"
      );
    }

    const staffUserId = req.user ? req.user.id : null;
    const result = await recordPayment(
      {
        invoice_id: invoiceId,
        amount,
        method,
        reference_no: referenceNo,
      },
      staffUserId
    );

    return sendSuccess(res, result, "Payment recorded successfully", 201);
  } catch (err) {
    return next(err);
  }
}

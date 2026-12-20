// Nandana (Owner / Admin Portal) — Express controllers.
import { z } from "zod";
import { AppError, sendSuccess } from "../../utils/response.js";
import { buildAdminReportPdfBuffer } from "../../utils/reportPdf.js";
import {
  createTeamInvite,
  listPendingInvites,
  regenerateTeamInvite,
  revokeTeamInvite,
} from "../invites/invites.service.js";
import {
  addVehicleLog,
  createAdminLesson,
  createInvoice,
  createStaffOrInstructorUser,
  createVehicle,
  generatePayrollForMonth,
  getAdminTimetable,
  getDashboardSummary,
  getLearnerById,
  getReportsSummary,
  listDueInvoices,
  listEnquiries,
  listExpiringLicences,
  listInvoices,
  listLearners,
  listLicences,
  listPayroll,
  listVehicles,
  reassignAdminLesson,
  reassignBreakdownLessons,
  recordInvoicePayment,
  toggleInstructorLeave,
  traceTrafficFine,
  updateEnquiry,
  updateLicenceApplication,
  updatePayrollStatus,
  updateVehicle,
  verifyLearnerKyc,
} from "./admin.service.js";

const uuidParamSchema = z.string().uuid("Invalid ID");
const verifyKycBodySchema = z.object({ kyc_verified: z.boolean() });
const dateStrSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format");

const createVehicleSchema = z.object({
  code: z.string().min(2).max(30),
  registration_no: z.string().min(4).max(30),
  model_name: z.string().min(2).max(100),
  vehicle_kind: z.enum(["CAR", "SCOOTER"]),
  is_dual_control: z.boolean().default(true),
  status: z.enum(["AVAILABLE", "IN_LESSON", "MAINTENANCE", "BREAKDOWN"]).optional(),
  odometer_km: z.number().int().min(0).optional(),
  insurance_expiry: dateStrSchema,
  puc_expiry: dateStrSchema,
  next_service_due: dateStrSchema,
});

const updateVehicleSchema = z
  .object({
    status: z.enum(["AVAILABLE", "IN_LESSON", "MAINTENANCE", "BREAKDOWN"]).optional(),
    odometer_km: z.number().int().min(0).optional(),
    insurance_expiry: dateStrSchema.optional(),
    puc_expiry: dateStrSchema.optional(),
    next_service_due: dateStrSchema.optional(),
    model_name: z.string().min(2).max(100).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, "Provide at least one field to update");

const vehicleLogSchema = z.object({
  log_kind: z.enum(["FUEL", "SERVICE", "REPAIR", "BREAKDOWN"]),
  amount: z.number().min(0).default(0),
  odometer_km: z.number().int().min(0).optional(),
  location: z.string().max(200).optional(),
  description: z.string().min(3).max(500),
});

const reassignBreakdownSchema = z.object({
  replacement_vehicle_id: z.string().uuid().optional().nullable(),
});

const traceFineSchema = z
  .object({
    vehicle_id: z.string().uuid("Select a valid vehicle"),
    incident_time: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid timestamp"),
    save_fine: z.boolean().default(false),
    challan_no: z.string().max(80).optional(),
    location: z.string().max(200).optional(),
    violation_type: z.string().max(120).optional(),
    amount: z.number().min(0).optional(),
  })
  .refine(
    (d) =>
      !d.save_fine ||
      (Boolean(d.challan_no?.trim()) &&
        Boolean(d.violation_type?.trim()) &&
        typeof d.amount === "number"),
    "Challan number, violation type, and amount are required when saving a fine"
  );

export async function dashboard(req, res, next) {
  try {
    const period = ["today", "week", "month"].includes(req.query.period) ? req.query.period : "month";
    const data = await getDashboardSummary(period);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function learnersList(req, res, next) {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const kycStatus = ["all", "verified", "pending"].includes(req.query.kyc_status)
      ? req.query.kyc_status
      : "all";
    const data = await listLearners({ search, kycStatus });
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function learnerDetail(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid learner ID format", "VALIDATION_ERROR");
    }
    const data = await getLearnerById(parsedId.data);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function updateLearnerKyc(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid learner ID format", "VALIDATION_ERROR");
    }
    const parsedBody = verifyKycBodySchema.safeParse(req.body);
    if (!parsedBody.success) {
      throw new AppError(400, "kyc_verified must be a boolean", "VALIDATION_ERROR");
    }
    const data = await verifyLearnerKyc(parsedId.data, parsedBody.data.kyc_verified);
    return sendSuccess(res, data, "KYC status updated");
  } catch (err) {
    return next(err);
  }
}

export async function vehiclesList(_req, res, next) {
  try {
    const data = await listVehicles();
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function addVehicle(req, res, next) {
  try {
    const parsed = createVehicleSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid vehicle data", "VALIDATION_ERROR");
    }
    const data = await createVehicle(parsed.data);
    return sendSuccess(res, data, "Vehicle added", 201);
  } catch (err) {
    return next(err);
  }
}

export async function editVehicle(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid vehicle ID format", "VALIDATION_ERROR");
    }
    const parsed = updateVehicleSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid update payload", "VALIDATION_ERROR");
    }
    const data = await updateVehicle(parsedId.data, parsed.data);
    return sendSuccess(res, data, "Vehicle updated");
  } catch (err) {
    return next(err);
  }
}

export async function createVehicleLog(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid vehicle ID format", "VALIDATION_ERROR");
    }
    const parsed = vehicleLogSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid log data", "VALIDATION_ERROR");
    }
    const data = await addVehicleLog(parsedId.data, req.user.id, parsed.data);
    return sendSuccess(res, data, "Vehicle log recorded", 201);
  } catch (err) {
    return next(err);
  }
}

export async function reassignVehicleBreakdown(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid vehicle ID format", "VALIDATION_ERROR");
    }
    const parsed = reassignBreakdownSchema.safeParse(req.body || {});
    if (!parsed.success) {
      throw new AppError(400, "Invalid replacement vehicle ID", "VALIDATION_ERROR");
    }
    const data = await reassignBreakdownLessons(
      parsedId.data,
      parsed.data.replacement_vehicle_id || null
    );
    return sendSuccess(res, data, "Breakdown reassignment completed");
  } catch (err) {
    return next(err);
  }
}

const lessonStatusEnum = z.enum([
  "SCHEDULED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "LATE_CANCELLED",
  "NO_SHOW",
]);

const createLessonSchema = z.object({
  learner_id: z.string().uuid("Select a valid learner"),
  instructor_id: z.string().uuid("Select a valid instructor"),
  vehicle_id: z.string().uuid("Select a valid vehicle"),
  lesson_kind: z
    .enum(["REGULAR", "TRIAL", "SIMULATOR", "THEORY", "EXTRA", "REFRESHER", "RTO_TEST"])
    .default("REGULAR"),
  start_time: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid start time"),
  end_time: z.string().refine((v) => !Number.isNaN(Date.parse(v)), "Invalid end time"),
  pickup_required: z.boolean().optional(),
  pickup_address: z.string().max(300).optional(),
});

const reassignLessonSchema = z
  .object({
    instructor_id: z.string().uuid().optional(),
    vehicle_id: z.string().uuid().optional(),
    start_time: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid start time")
      .optional(),
    end_time: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid end time")
      .optional(),
    status: lessonStatusEnum.optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, "Provide at least one field to update");

const instructorLeaveSchema = z.object({
  is_on_leave: z.boolean(),
  leave_note: z.string().max(250).nullable().optional(),
});

const enquiryStatusValues = [
  "NEW",
  "TRIAL_BOOKED",
  "TRIAL_DONE",
  "FOLLOW_UP",
  "CONVERTED",
  "LOST",
];
const enquirySourceValues = ["CALL", "WALK_IN", "WHATSAPP", "WEBSITE"];

const updateEnquirySchema = z
  .object({
    status: z.enum(enquiryStatusValues).optional(),
    assigned_staff_id: z.string().uuid().nullable().optional(),
    follow_up_date: dateStrSchema.nullable().optional(),
    notes: z.string().max(1000).nullable().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, "Provide at least one field to update");

export async function fineTrace(req, res, next) {
  try {
    const parsed = traceFineSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid fine trace input", "VALIDATION_ERROR");
    }
    const data = await traceTrafficFine(parsed.data);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function timetable(req, res, next) {
  try {
    const status =
      typeof req.query.status === "string" && lessonStatusEnum.safeParse(req.query.status).success
        ? req.query.status
        : null;
    const instructorId =
      typeof req.query.instructor_id === "string" &&
        uuidParamSchema.safeParse(req.query.instructor_id).success
        ? req.query.instructor_id
        : null;
    const vehicleId =
      typeof req.query.vehicle_id === "string" &&
        uuidParamSchema.safeParse(req.query.vehicle_id).success
        ? req.query.vehicle_id
        : null;
    const start =
      typeof req.query.start === "string" && !Number.isNaN(Date.parse(req.query.start))
        ? req.query.start
        : null;
    const end =
      typeof req.query.end === "string" && !Number.isNaN(Date.parse(req.query.end))
        ? req.query.end
        : null;

    const data = await getAdminTimetable({ start, end, instructorId, vehicleId, status });
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function addLesson(req, res, next) {
  try {
    const parsed = createLessonSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid lesson payload", "VALIDATION_ERROR");
    }
    const data = await createAdminLesson(parsed.data);
    return sendSuccess(res, data, "Lesson scheduled", 201);
  } catch (err) {
    return next(err);
  }
}

export async function reassignLesson(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid lesson ID format", "VALIDATION_ERROR");
    }
    const parsed = reassignLessonSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid reassignment payload", "VALIDATION_ERROR");
    }
    const data = await reassignAdminLesson(parsedId.data, parsed.data);
    return sendSuccess(res, data, "Lesson updated");
  } catch (err) {
    return next(err);
  }
}

export async function updateInstructorLeave(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid instructor ID format", "VALIDATION_ERROR");
    }
    const parsed = instructorLeaveSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "is_on_leave must be a boolean", "VALIDATION_ERROR");
    }
    const data = await toggleInstructorLeave(parsedId.data, {
      isOnLeave: parsed.data.is_on_leave,
      leaveNote: parsed.data.leave_note,
    });
    return sendSuccess(res, data, "Instructor availability updated");
  } catch (err) {
    return next(err);
  }
}

export async function enquiriesList(req, res, next) {
  try {
    const status = enquiryStatusValues.includes(req.query.status) ? req.query.status : "all";
    const source = enquirySourceValues.includes(req.query.source) ? req.query.source : "all";
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const data = await listEnquiries({ status, source, search });
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

const licenceStageValues = [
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

const updateLicenceSchema = z
  .object({
    stage: z.enum(licenceStageValues).optional(),
    ll_application_no: z.string().max(80).nullable().optional(),
    ll_number: z.string().max(80).nullable().optional(),
    ll_issue_date: dateStrSchema.nullable().optional(),
    dl_test_date: z
      .string()
      .refine((v) => !Number.isNaN(Date.parse(v)), "Invalid test date")
      .nullable()
      .optional(),
    test_vehicle_id: z.string().uuid().nullable().optional(),
    dl_number: z.string().max(80).nullable().optional(),
    notes: z.string().max(1000).nullable().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, "Provide at least one field to update");

const invoiceStatusValues = ["UNPAID", "PARTIAL", "PAID"];

const createInvoiceSchema = z.object({
  learner_id: z.string().uuid("Select a valid learner"),
  enrollment_id: z.string().uuid().nullable().optional(),
  school_fee: z.number().min(0, "School fee cannot be negative"),
  govt_rto_fee: z.number().min(0, "RTO fee cannot be negative").default(0),
  due_date: dateStrSchema.nullable().optional(),
});

const recordPaymentSchema = z.object({
  amount: z.number().positive("Payment amount must be greater than 0"),
  method: z.enum(["CASH", "CARD", "UPI"]),
  reference_no: z.string().max(100).optional(),
});

export async function editEnquiry(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid enquiry ID format", "VALIDATION_ERROR");
    }
    const parsed = updateEnquirySchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid enquiry update", "VALIDATION_ERROR");
    }
    const data = await updateEnquiry(parsedId.data, parsed.data);
    return sendSuccess(res, data, "Enquiry updated");
  } catch (err) {
    return next(err);
  }
}

export async function licencesList(req, res, next) {
  try {
    const stage = licenceStageValues.includes(req.query.stage) ? req.query.stage : "all";
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const data = await listLicences({ stage, search });
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function expiringLicences(_req, res, next) {
  try {
    const data = await listExpiringLicences();
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function editLicence(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid licence ID format", "VALIDATION_ERROR");
    }
    const parsed = updateLicenceSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid licence update", "VALIDATION_ERROR");
    }
    const data = await updateLicenceApplication(parsedId.data, parsed.data);
    return sendSuccess(res, data, "Licence updated");
  } catch (err) {
    return next(err);
  }
}

export async function invoicesList(req, res, next) {
  try {
    const status = invoiceStatusValues.includes(req.query.status) ? req.query.status : "all";
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const data = await listInvoices({ status, search });
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function duesList(_req, res, next) {
  try {
    const data = await listDueInvoices();
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function addInvoice(req, res, next) {
  try {
    const parsed = createInvoiceSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid invoice data", "VALIDATION_ERROR");
    }
    const data = await createInvoice(parsed.data);
    return sendSuccess(res, data, "Invoice created", 201);
  } catch (err) {
    return next(err);
  }
}

const monthStrSchema = z.string().regex(/^\d{4}-\d{2}$/, "Use YYYY-MM format");

const generatePayrollSchema = z.object({
  month: monthStrSchema.optional(),
});

const payPayrollSchema = z.object({
  status: z.enum(["APPROVED", "PAID"]).default("PAID"),
  deductions: z.number().min(0).optional(),
});

export async function addPayment(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid invoice ID format", "VALIDATION_ERROR");
    }
    const parsed = recordPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid payment data", "VALIDATION_ERROR");
    }
    const data = await recordInvoicePayment(parsedId.data, req.user.id, parsed.data);
    return sendSuccess(res, data, "Payment recorded", 201);
  } catch (err) {
    return next(err);
  }
}

export async function payrollList(req, res, next) {
  try {
    const month =
      typeof req.query.month === "string" && monthStrSchema.safeParse(req.query.month).success
        ? req.query.month
        : undefined;
    const data = await listPayroll(month);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function generatePayroll(req, res, next) {
  try {
    const parsed = generatePayrollSchema.safeParse(req.body || {});
    if (!parsed.success) {
      throw new AppError(400, "Use YYYY-MM format for month", "VALIDATION_ERROR");
    }
    const data = await generatePayrollForMonth(parsed.data.month);
    return sendSuccess(res, data, "Payroll generated");
  } catch (err) {
    return next(err);
  }
}

export async function payPayroll(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.id);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid payroll ID format", "VALIDATION_ERROR");
    }
    const parsed = payPayrollSchema.safeParse(req.body || {});
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid payroll update", "VALIDATION_ERROR");
    }
    const data = await updatePayrollStatus(parsedId.data, parsed.data);
    return sendSuccess(res, data, `Payroll marked ${parsed.data.status}`);
  } catch (err) {
    return next(err);
  }
}

export async function reportsSummary(req, res, next) {
  try {
    const period = ["today", "week", "month"].includes(req.query.period) ? req.query.period : "month";
    const data = await getReportsSummary(period);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function reportsPdf(req, res, next) {
  try {
    const period = ["today", "week", "month"].includes(req.query.period) ? req.query.period : "month";
    const data = await getReportsSummary(period);
    const pdfBuffer = await buildAdminReportPdfBuffer(data);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="firstgear-report-${period}.pdf"`);
    res.setHeader("Content-Length", pdfBuffer.length);
    return res.status(200).send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
}

const createTeamMemberSchema = z.object({
  full_name: z.string().min(2).max(150),
  email: z.string().email(),
  phone: z.string().min(8).max(20),
  password: z.string().min(6),
  role: z.enum(["INSTRUCTOR", "STAFF"]),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).default("OTHER"),
  shift: z.enum(["MORNING", "EVENING", "FULL_DAY"]).default("MORNING"),
  can_teach_car: z.boolean().default(true),
  can_teach_scooter: z.boolean().default(false),
  hourly_rate: z.number().min(0).default(300),
});

export async function createTeamMember(req, res, next) {
  try {
    const parsed = createTeamMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message || "Invalid account details",
        "VALIDATION_ERROR"
      );
    }
    const data = await createStaffOrInstructorUser(parsed.data);
    return sendSuccess(res, data, `${parsed.data.role} account created`, 201);
  } catch (err) {
    return next(err);
  }
}

const createInviteSchema = z.object({
  role: z.enum(["INSTRUCTOR", "STAFF"]),
  email: z.string().trim().email("Enter the invitee's valid email address."),
  full_name: z.string().trim().max(150).optional().or(z.literal("")),
  shift: z.enum(["MORNING", "EVENING", "FULL_DAY"]).default("MORNING"),
  can_teach_car: z.boolean().default(true),
  can_teach_scooter: z.boolean().default(false),
  hourly_rate: z.coerce.number().min(0).max(10000).default(300),
  expires_in_hours: z.coerce
    .number()
    .int()
    .refine((v) => v === 4 || v === 12 || v === 24, {
      message: "Link expiry must be 4, 12, or 24 hours.",
    })
    .default(24),
});

export async function invitesList(req, res, next) {
  try {
    const data = await listPendingInvites();
    return sendSuccess(res, { invites: data });
  } catch (err) {
    return next(err);
  }
}

export async function createInvite(req, res, next) {
  try {
    const parsed = createInviteSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message || "Invalid invite payload",
        "VALIDATION_ERROR"
      );
    }
    const data = await createTeamInvite({
      ...parsed.data,
      frontendOrigin: req.headers.origin,
    });
    return sendSuccess(res, data, "One-time invite link generated", 201);
  } catch (err) {
    return next(err);
  }
}

export async function regenerateInvite(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.userId);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid invite user ID", "VALIDATION_ERROR");
    }
    const rawHours = Number(req.body?.expires_in_hours);
    const expiresInHours = [4, 12, 24].includes(rawHours) ? rawHours : 24;
    const data = await regenerateTeamInvite(parsedId.data, {
      expires_in_hours: expiresInHours,
      frontendOrigin: req.headers.origin,
    });
    return sendSuccess(res, data, "New one-time invite link generated");
  } catch (err) {
    return next(err);
  }
}

export async function revokeInvite(req, res, next) {
  try {
    const parsedId = uuidParamSchema.safeParse(req.params.userId);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid invite user ID", "VALIDATION_ERROR");
    }
    const data = await revokeTeamInvite(parsedId.data);
    return sendSuccess(res, data, "Invite link revoked");
  } catch (err) {
    return next(err);
  }
}
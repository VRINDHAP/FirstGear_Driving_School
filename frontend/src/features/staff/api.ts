// API helper functions for the Staff Portal (Vrindha).
// Each function uses our shared apiRequest() helper from src/lib/api-client.ts,
// which automatically adds the base URL and the logged-in user's token.
import { apiRequest } from "@/lib/api-client";
import type {
  AdmissionEnrollmentItem,
  AdmissionsOverview,
  ConvertEnquiryResult,
  CreateAdmissionInput,
  CreateEnquiryInput,
  CreateLessonInput,
  Enquiry,
  EnrollmentStatus,
  Learner,
  LearnerFilters,
  LicenceTrackingResponse,
  PaymentsOverview,
  RecordPaymentInput,
  StaffDashboardSummary,
  StaffInvoiceItem,
  StaffLessonItem,
  StaffLicenceItem,
  StaffPaymentReceipt,
  TimetableResponse,
  UpdateLearnerInput,
  UpdateLessonStatusInput,
  UpdateLicenceInput,
} from "@/features/staff/types";

// 1. Get all enquiries from the backend (GET /api/v1/staff/enquiries).
export async function getEnquiries() {
  return apiRequest<Enquiry[]>("/staff/enquiries");
}

// 2. Save a new enquiry (POST /api/v1/staff/enquiries).
export async function createEnquiry(input: CreateEnquiryInput) {
  return apiRequest<Enquiry>("/staff/enquiries", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// 3. Convert an enquiry into a learner (POST /api/v1/staff/enquiries/:id/convert).
export async function convertEnquiry(id: string) {
  return apiRequest<ConvertEnquiryResult>("/staff/enquiries/" + id + "/convert", {
    method: "POST",
  });
}

// 4. Get all learners with optional search and status filters (GET /api/v1/staff/learners).
export async function fetchLearners(filters: LearnerFilters = {}) {
  const params = new URLSearchParams();
  if (filters.search && filters.search.trim() !== "") {
    params.set("search", filters.search.trim());
  }
  if (filters.status && filters.status !== "ALL") {
    params.set("status", filters.status);
  }
  const queryString = params.toString();
  const path = queryString ? "/staff/learners?" + queryString : "/staff/learners";
  return apiRequest<Learner[]>(path);
}

// 5. Get a single learner by ID (GET /api/v1/staff/learners/:id).
export async function fetchLearnerById(id: string) {
  return apiRequest<Learner>("/staff/learners/" + encodeURIComponent(id));
}

// 6. Update editable learner details (PATCH /api/v1/staff/learners/:id).
export async function updateLearner(id: string, input: UpdateLearnerInput) {
  return apiRequest<Learner>("/staff/learners/" + encodeURIComponent(id), {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

// 7. Get staff dashboard summary (GET /api/v1/staff/dashboard).
export async function fetchStaffDashboard() {
  return apiRequest<StaffDashboardSummary>("/staff/dashboard");
}

// 8. Admissions (GET/POST /staff/admissions, PATCH /staff/admissions/:id).
export async function fetchAdmissions() {
  return apiRequest<AdmissionsOverview>("/staff/admissions");
}

export async function createAdmission(input: CreateAdmissionInput) {
  return apiRequest<{
    enrollment: AdmissionEnrollmentItem;
    invoice: StaffInvoiceItem | null;
    licence_application: StaffLicenceItem | null;
  }>("/staff/admissions", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateAdmissionStatus(id: string, status: EnrollmentStatus) {
  return apiRequest<AdmissionEnrollmentItem>(
    "/staff/admissions/" + encodeURIComponent(id),
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}

// 9. Timetable (GET/POST /staff/timetable, PATCH /staff/timetable/:id).
export async function fetchTimetable(
  filters: {
    date?: string;
    status?: string;
    instructor_id?: string;
    vehicle_id?: string;
  } = {}
) {
  const params = new URLSearchParams();
  if (filters.date && filters.date.trim() !== "") {
    params.set("date", filters.date.trim());
  }
  if (filters.status && filters.status !== "ALL") {
    params.set("status", filters.status);
  }
  if (filters.instructor_id && filters.instructor_id.trim() !== "") {
    params.set("instructor_id", filters.instructor_id.trim());
  }
  if (filters.vehicle_id && filters.vehicle_id.trim() !== "") {
    params.set("vehicle_id", filters.vehicle_id.trim());
  }
  const qs = params.toString();
  const path = qs ? "/staff/timetable?" + qs : "/staff/timetable";
  return apiRequest<TimetableResponse>(path);
}

export async function createLesson(input: CreateLessonInput) {
  return apiRequest<StaffLessonItem>("/staff/timetable", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateLessonStatus(id: string, input: UpdateLessonStatusInput) {
  return apiRequest<StaffLessonItem>("/staff/timetable/" + encodeURIComponent(id), {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

// 10. Licence Tracking (GET /staff/licence-tracking, PATCH /staff/licence-tracking/:id).
export async function fetchLicenceTracking(stage = "ALL") {
  const params = new URLSearchParams();
  if (stage && stage !== "ALL") {
    params.set("stage", stage);
  }
  const qs = params.toString();
  const path = qs ? "/staff/licence-tracking?" + qs : "/staff/licence-tracking";
  return apiRequest<LicenceTrackingResponse>(path);
}

export async function updateLicenceTracking(id: string, input: UpdateLicenceInput) {
  return apiRequest<StaffLicenceItem>(
    "/staff/licence-tracking/" + encodeURIComponent(id),
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
}

// 11. Payments (GET/POST /staff/payments).
export async function fetchPayments(filters: { learner_id?: string; status?: string } = {}) {
  const params = new URLSearchParams();
  if (filters.learner_id && filters.learner_id.trim() !== "") {
    params.set("learner_id", filters.learner_id.trim());
  }
  if (filters.status && filters.status !== "ALL") {
    params.set("status", filters.status);
  }
  const qs = params.toString();
  const path = qs ? "/staff/payments?" + qs : "/staff/payments";
  return apiRequest<PaymentsOverview>(path);
}

export async function recordPayment(input: RecordPaymentInput) {
  return apiRequest<{
    payment: StaffPaymentReceipt;
    invoice: StaffInvoiceItem;
  }>("/staff/payments", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

// Existing grouped API object (keeps use-staff-dashboard.ts working).
export const staffApi = {
  getDashboard: fetchStaffDashboard,
  getEnquiries,
  createEnquiry,
  convertEnquiry,
  fetchLearners,
  fetchLearnerById,
  updateLearner,
  fetchAdmissions,
  createAdmission,
  updateAdmissionStatus,
  fetchTimetable,
  createLesson,
  updateLessonStatus,
  fetchLicenceTracking,
  updateLicenceTracking,
  fetchPayments,
  recordPayment,
};

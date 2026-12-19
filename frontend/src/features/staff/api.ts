// API helper functions for the Staff Portal (Vrindha).
// Each function uses our shared apiRequest() helper from src/lib/api-client.ts,
// which automatically adds the base URL and the logged-in user's token.
import { apiRequest } from "@/lib/api-client";
import type {
  ConvertEnquiryResult,
  CreateEnquiryInput,
  Enquiry,
  Learner,
  LearnerFilters,
  StaffDashboardSummary,
  UpdateLearnerInput,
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

// Existing grouped API object (keeps use-staff-dashboard.ts working).
export const staffApi = {
  getDashboard: () => apiRequest<StaffDashboardSummary>("/staff/dashboard"),
  getEnquiries,
  createEnquiry,
  convertEnquiry,
  fetchLearners,
  fetchLearnerById,
  updateLearner,
};

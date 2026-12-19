// API helper functions for the Staff Portal (Vrindha).
// Each function uses our shared apiRequest() helper from src/lib/api-client.ts,
// which automatically adds the base URL and the logged-in user's token.
import { apiRequest } from "@/lib/api-client";
import type {
  ConvertEnquiryResult,
  CreateEnquiryInput,
  Enquiry,
  StaffDashboardSummary,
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

// Existing grouped API object (keeps use-staff-dashboard.ts working).
export const staffApi = {
  getDashboard: () => apiRequest<StaffDashboardSummary>("/staff/dashboard"),
  getEnquiries,
  createEnquiry,
  convertEnquiry,
};

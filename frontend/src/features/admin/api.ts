import { apiRequest } from "@/lib/api-client";
import type {
  AdminDashboardSummary,
  AdminEnquiriesResponse,
  AdminInvoicesResponse,
  AdminLearnerDetail,
  AdminLearnerSummary,
  AdminLicencesResponse,
  AdminPayrollResponse,
  AdminReportsSummary,
  AdminTimetableLesson,
  AdminTimetableResponse,
  AdminVehicleItem,
  AdminVehicleLog,
  AdminVehiclesResponse,
  CreateInvoicePayload,
  CreateLessonPayload,
  CreateTeamInvitePayload,
  CreateTeamInviteResponse,
  CreateTeamMemberPayload,
  CreateTeamMemberResponse,
  PendingTeamInvite,
  CreateVehicleLogPayload,
  DashboardPeriod,
  EnquirySource,
  EnquiryStatus,
  InvoiceStatus,
  KycFilter,
  LessonStatus,
  LicenceStage,
  ReassignBreakdownResult,
  ReassignLessonPayload,
  RecordPaymentPayload,
  TraceTrafficFinePayload,
  TraceTrafficFineResponse,
  UpdateEnquiryPayload,
  UpdateLicencePayload,
  VehicleStatus,
  VerifyKycResponse,
} from "@/features/admin/types";

export const adminApi = {
  getDashboard: (period: DashboardPeriod = "month") =>
    apiRequest<AdminDashboardSummary>(`/admin/dashboard?period=${period}`),

  getLearners: (params: { search?: string; kycStatus?: KycFilter } = {}) => {
    const query = new URLSearchParams();
    if (params.search?.trim()) query.set("search", params.search.trim());
    if (params.kycStatus && params.kycStatus !== "all") {
      query.set("kyc_status", params.kycStatus);
    }
    const qs = query.toString();
    return apiRequest<AdminLearnerSummary[]>(`/admin/learners${qs ? `?${qs}` : ""}`);
  },

  getLearnerById: (learnerId: string) =>
    apiRequest<AdminLearnerDetail>(`/admin/learners/${learnerId}`),

  verifyLearnerKyc: (learnerId: string, kycVerified: boolean) =>
    apiRequest<VerifyKycResponse>(`/admin/learners/${learnerId}/verify-kyc`, {
      method: "PATCH",
      body: JSON.stringify({ kyc_verified: kycVerified }),
    }),

  getVehicles: () => apiRequest<AdminVehiclesResponse>("/admin/vehicles"),

  updateVehicleStatus: (vehicleId: string, status: VehicleStatus) =>
    apiRequest<AdminVehicleItem>(`/admin/vehicles/${vehicleId}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  addVehicleLog: (vehicleId: string, payload: CreateVehicleLogPayload) =>
    apiRequest<AdminVehicleLog>(`/admin/vehicles/${vehicleId}/logs`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  reassignBreakdown: (vehicleId: string, replacementVehicleId?: string) =>
    apiRequest<ReassignBreakdownResult>(`/admin/vehicles/${vehicleId}/reassign-breakdown`, {
      method: "POST",
      body: JSON.stringify(
        replacementVehicleId ? { replacement_vehicle_id: replacementVehicleId } : {}
      ),
    }),

  traceTrafficFine: (payload: TraceTrafficFinePayload) =>
    apiRequest<TraceTrafficFineResponse>("/admin/fines/trace", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getTimetable: (
    filters: {
      instructorId?: string;
      vehicleId?: string;
      status?: LessonStatus | "all";
    } = {}
  ) => {
    const query = new URLSearchParams();
    if (filters.instructorId) query.set("instructor_id", filters.instructorId);
    if (filters.vehicleId) query.set("vehicle_id", filters.vehicleId);
    if (filters.status && filters.status !== "all") query.set("status", filters.status);
    const qs = query.toString();
    return apiRequest<AdminTimetableResponse>(`/admin/timetable${qs ? `?${qs}` : ""}`);
  },

  createLesson: (payload: CreateLessonPayload) =>
    apiRequest<AdminTimetableLesson>("/admin/lessons", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  reassignLesson: (lessonId: string, payload: ReassignLessonPayload) =>
    apiRequest<AdminTimetableLesson>(`/admin/lessons/${lessonId}/reassign`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  toggleInstructorLeave: (instructorId: string, isOnLeave: boolean, leaveNote?: string | null) =>
    apiRequest<{ id: string; is_on_leave: boolean; leave_note: string | null }>(
      `/admin/instructors/${instructorId}/leave`,
      {
        method: "PATCH",
        body: JSON.stringify({ is_on_leave: isOnLeave, leave_note: leaveNote ?? null }),
      }
    ),

  getEnquiries: (
    filters: {
      status?: EnquiryStatus | "all";
      source?: EnquirySource | "all";
      search?: string;
    } = {}
  ) => {
    const query = new URLSearchParams();
    if (filters.status && filters.status !== "all") query.set("status", filters.status);
    if (filters.source && filters.source !== "all") query.set("source", filters.source);
    if (filters.search?.trim()) query.set("search", filters.search.trim());
    const qs = query.toString();
    return apiRequest<AdminEnquiriesResponse>(`/admin/enquiries${qs ? `?${qs}` : ""}`);
  },

  updateEnquiry: (enquiryId: string, payload: UpdateEnquiryPayload) =>
    apiRequest(`/admin/enquiries/${enquiryId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getLicences: (filters: { stage?: LicenceStage | "all"; search?: string } = {}) => {
    const query = new URLSearchParams();
    if (filters.stage && filters.stage !== "all") query.set("stage", filters.stage);
    if (filters.search?.trim()) query.set("search", filters.search.trim());
    const qs = query.toString();
    return apiRequest<AdminLicencesResponse>(`/admin/licences${qs ? `?${qs}` : ""}`);
  },

  updateLicence: (licenceId: string, payload: UpdateLicencePayload) =>
    apiRequest(`/admin/licences/${licenceId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getInvoices: (filters: { status?: InvoiceStatus | "all"; search?: string } = {}) => {
    const query = new URLSearchParams();
    if (filters.status && filters.status !== "all") query.set("status", filters.status);
    if (filters.search?.trim()) query.set("search", filters.search.trim());
    const qs = query.toString();
    return apiRequest<AdminInvoicesResponse>(`/admin/invoices${qs ? `?${qs}` : ""}`);
  },

  createInvoice: (payload: CreateInvoicePayload) =>
    apiRequest("/admin/invoices", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  recordPayment: (invoiceId: string, payload: RecordPaymentPayload) =>
    apiRequest(`/admin/invoices/${invoiceId}/payments`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getPayroll: (month: string) =>
    apiRequest<AdminPayrollResponse>(`/admin/payroll?month=${encodeURIComponent(month)}`),

  generatePayroll: (month: string) =>
    apiRequest<AdminPayrollResponse>("/admin/payroll/generate", {
      method: "POST",
      body: JSON.stringify({ month }),
    }),

  updatePayrollStatus: (
    payrollId: string,
    payload: { status: "APPROVED" | "PAID"; deductions?: number }
  ) =>
    apiRequest(`/admin/payroll/${payrollId}/pay`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getReportsSummary: (period: DashboardPeriod = "month") =>
    apiRequest<AdminReportsSummary>(`/admin/reports/summary?period=${period}`),

  createTeamMember: (payload: CreateTeamMemberPayload) =>
    apiRequest<CreateTeamMemberResponse>("/admin/users", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  listTeamInvites: () =>
    apiRequest<{ invites: PendingTeamInvite[] }>("/admin/invites"),

  createTeamInvite: (payload: CreateTeamInvitePayload) =>
    apiRequest<CreateTeamInviteResponse>("/admin/invites", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  regenerateTeamInvite: (userId: string, expiresInHours: 4 | 12 | 24 = 24) =>
    apiRequest<{ user_id: string; role: string; token: string; invite_url: string; expires_at: string }>(
      `/admin/invites/${userId}/regenerate`,
      {
        method: "POST",
        body: JSON.stringify({ expires_in_hours: expiresInHours }),
      }
    ),

  revokeTeamInvite: (userId: string) =>
    apiRequest<{ revoked: boolean; user_id: string }>(`/admin/invites/${userId}`, {
      method: "DELETE",
    }),
};

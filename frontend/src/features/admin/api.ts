import { apiRequest } from "@/lib/api-client";
import type {
  AdminDashboardSummary,
  AdminLearnerDetail,
  AdminLearnerSummary,
  DashboardPeriod,
  KycFilter,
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
};

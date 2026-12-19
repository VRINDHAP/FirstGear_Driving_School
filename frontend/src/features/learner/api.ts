import { apiRequest } from "@/lib/api-client";
import type {
  LearnerDashboardSummary,
  LearnerInvoice,
  LearnerLesson,
  LearnerProfile,
  LearnerProfileUpdate,
} from "@/features/learner/types";

export const learnerApi = {
  getDashboard: () => apiRequest<LearnerDashboardSummary>("/learner/dashboard"),
  getProfile: () => apiRequest<LearnerProfile>("/learner/profile"),
  updateProfile: (payload: LearnerProfileUpdate) =>
    apiRequest<LearnerProfile>("/learner/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  getLessons: () => apiRequest<LearnerLesson[]>("/learner/lessons"),
  getPayments: () => apiRequest<LearnerInvoice[]>("/learner/payments"),
  getInvoiceById: (id: string) =>
    apiRequest<LearnerInvoice>(`/learner/invoices/${id}`),
};

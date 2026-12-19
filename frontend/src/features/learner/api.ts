import { apiRequest } from "@/lib/api-client";
import type { LearnerDashboardSummary } from "@/features/learner/types";

export const learnerApi = {
  getDashboard: () => apiRequest<LearnerDashboardSummary>("/learner/dashboard"),
};

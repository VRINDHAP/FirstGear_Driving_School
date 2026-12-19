import { apiRequest } from "@/lib/api-client";
import type {
  LearnerDashboardSummary,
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
};

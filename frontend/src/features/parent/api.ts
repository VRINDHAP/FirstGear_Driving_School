import { apiRequest } from "@/lib/api-client";
import type {
  LinkedChildSummary,
  ParentAttendanceResponse,
  ParentDashboardResponse,
  ParentLearnerProfileResponse,
  ParentLicenceResponse,
  ParentPaymentsResponse,
  ParentProgressResponse,
  ParentScheduleResponse,
} from "@/features/parent/types";

function withLearnerId(path: string, learnerId?: string) {
  if (!learnerId || learnerId.trim() === "") return path;
  return path + "?learner_id=" + encodeURIComponent(learnerId.trim());
}

export const parentApi = {
  getChildren: () => apiRequest<LinkedChildSummary[]>("/parent/children"),
  getDashboard: (learnerId?: string) =>
    apiRequest<ParentDashboardResponse>(withLearnerId("/parent/dashboard", learnerId)),
  getLearnerProfile: (learnerId?: string) =>
    apiRequest<ParentLearnerProfileResponse>(
      withLearnerId("/parent/learner-profile", learnerId)
    ),
  getSchedule: (learnerId?: string) =>
    apiRequest<ParentScheduleResponse>(withLearnerId("/parent/schedule", learnerId)),
  getAttendance: (learnerId?: string) =>
    apiRequest<ParentAttendanceResponse>(withLearnerId("/parent/attendance", learnerId)),
  getProgress: (learnerId?: string) =>
    apiRequest<ParentProgressResponse>(withLearnerId("/parent/progress", learnerId)),
  getLicence: (learnerId?: string) =>
    apiRequest<ParentLicenceResponse>(withLearnerId("/parent/licence", learnerId)),
  getPayments: (learnerId?: string) =>
    apiRequest<ParentPaymentsResponse>(withLearnerId("/parent/payments", learnerId)),
};

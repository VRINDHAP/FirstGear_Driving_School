import { apiRequest } from "@/lib/api-client";
import type { InstructorDashboardSummary } from "@/features/instructor/types";

export const instructorApi = {
  getDashboard: () => apiRequest<InstructorDashboardSummary>("/instructor/dashboard"),
};

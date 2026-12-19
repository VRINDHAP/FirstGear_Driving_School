import { apiRequest } from "@/lib/api-client";
import type { StaffDashboardSummary } from "@/features/staff/types";

export const staffApi = {
  getDashboard: () => apiRequest<StaffDashboardSummary>("/staff/dashboard"),
};

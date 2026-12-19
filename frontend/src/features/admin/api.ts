import { apiRequest } from "@/lib/api-client";
import type { AdminDashboardSummary } from "@/features/admin/types";

export const adminApi = {
  getDashboard: (period: "today" | "week" | "month" = "month") =>
    apiRequest<AdminDashboardSummary>(`/admin/dashboard?period=${period}`),
};

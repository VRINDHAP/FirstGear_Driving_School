"use client";

import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/features/admin/api";
import type { DashboardPeriod } from "@/features/admin/types";

export function useAdminReports(period: DashboardPeriod = "month") {
  return useQuery({
    queryKey: ["reports", period],
    queryFn: async () => {
      const res = await adminApi.getReportsSummary(period);
      return res.data;
    },
  });
}

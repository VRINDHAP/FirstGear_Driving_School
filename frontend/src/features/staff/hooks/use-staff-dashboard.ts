"use client";

import { useQuery } from "@tanstack/react-query";
import { staffApi } from "@/features/staff/api";
import type { StaffDashboardSummary } from "@/features/staff/types";

export function useStaffDashboard() {
  return useQuery<StaffDashboardSummary>({
    queryKey: ["staff", "dashboard"],
    queryFn: async () => {
      const res = await staffApi.getDashboard();
      return res.data;
    },
  });
}

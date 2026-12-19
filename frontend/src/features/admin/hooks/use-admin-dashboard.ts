"use client";

import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/features/admin/api";

export function useAdminDashboard(period: "today" | "week" | "month" = "month") {
  return useQuery({
    queryKey: ["admin", "dashboard", period],
    queryFn: async () => {
      const res = await adminApi.getDashboard(period);
      return res.data;
    },
  });
}

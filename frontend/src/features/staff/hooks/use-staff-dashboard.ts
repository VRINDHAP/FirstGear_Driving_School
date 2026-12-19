"use client";

import { useQuery } from "@tanstack/react-query";
import { staffApi } from "@/features/staff/api";

export function useStaffDashboard() {
  return useQuery({
    queryKey: ["staff", "dashboard"],
    queryFn: async () => {
      const res = await staffApi.getDashboard();
      return res.data;
    },
  });
}

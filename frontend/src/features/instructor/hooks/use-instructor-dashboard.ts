"use client";

import { useQuery } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";

export function useInstructorDashboard() {
  return useQuery({
    queryKey: ["instructor", "dashboard"],
    queryFn: async () => {
      const res = await instructorApi.getDashboard();
      return res.data;
    },
  });
}

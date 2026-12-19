"use client";

import { useQuery } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";

export function useInstructorPayroll() {
  return useQuery({
    queryKey: ["instructor", "payroll"],
    queryFn: async () => {
      const res = await instructorApi.getPayroll();
      return res.data;
    },
  });
}

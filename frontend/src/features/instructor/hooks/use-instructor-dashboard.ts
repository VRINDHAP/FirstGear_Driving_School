"use client";

// Dashboard data. Refetched every minute so time-based flags (e.g. "Start Lesson" becoming
// available 15 minutes before a lesson) update without the instructor reloading the page.
import { useQuery } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";

export function useInstructorDashboard() {
  return useQuery({
    queryKey: ["instructor", "dashboard"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const res = await instructorApi.getDashboard();
      return res.data;
    },
  });
}

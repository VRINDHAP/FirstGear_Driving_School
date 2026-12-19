"use client";

import { useQuery } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";

export function useInstructorLearners(search = "") {
  return useQuery({
    queryKey: ["instructor", "learners", search],
    queryFn: async () => {
      const res = await instructorApi.searchLearners(search);
      return res.data;
    },
  });
}

export function useInstructorLearnerHistory(learnerId: string | null) {
  return useQuery({
    queryKey: ["instructor", "learner-history", learnerId],
    enabled: Boolean(learnerId),
    queryFn: async () => {
      const res = await instructorApi.getLearnerHistory(learnerId as string);
      return res.data;
    },
  });
}

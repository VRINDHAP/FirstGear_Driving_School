"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";

export function useInstructorLearners(search = "") {
  return useQuery({
    queryKey: ["instructor", "learners", search],
    // Keep previous list visible while typing so searching feels silky smooth.
    placeholderData: keepPreviousData,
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
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await instructorApi.getLearnerHistory(learnerId as string);
      return res.data;
    },
  });
}

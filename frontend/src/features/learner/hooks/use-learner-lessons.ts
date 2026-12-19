"use client";

import { useQuery } from "@tanstack/react-query";
import { learnerApi } from "@/features/learner/api";

export function useLearnerLessons() {
  return useQuery({
    queryKey: ["lessons", "learner"],
    queryFn: async () => {
      const res = await learnerApi.getLessons();
      return res.data;
    },
  });
}

"use client";

import { useQuery } from "@tanstack/react-query";
import { learnerApi } from "@/features/learner/api";

export function useLearnerProgress() {
  return useQuery({
    queryKey: ["progress", "learner"],
    queryFn: async () => {
      const res = await learnerApi.getProgress();
      return res.data;
    },
  });
}

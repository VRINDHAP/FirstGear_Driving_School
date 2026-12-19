"use client";

import { useQuery } from "@tanstack/react-query";
import { learnerApi } from "@/features/learner/api";

export function useLearnerDashboard() {
  return useQuery({
    queryKey: ["learner", "dashboard"],
    queryFn: async () => {
      const res = await learnerApi.getDashboard();
      return res.data;
    },
  });
}

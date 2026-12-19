"use client";

import { useQuery } from "@tanstack/react-query";
import { learnerApi } from "@/features/learner/api";

export function useLearnerPayments() {
  return useQuery({
    queryKey: ["invoices", "learner"],
    queryFn: async () => {
      const res = await learnerApi.getPayments();
      return res.data;
    },
  });
}

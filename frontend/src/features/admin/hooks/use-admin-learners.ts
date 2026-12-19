"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/features/admin/api";
import type { KycFilter } from "@/features/admin/types";

export function useAdminLearners(search = "", kycStatus: KycFilter = "all") {
  return useQuery({
    queryKey: ["admin", "learners", search, kycStatus],
    queryFn: async () => {
      const res = await adminApi.getLearners({ search, kycStatus });
      return res.data;
    },
  });
}

export function useAdminLearnerDetail(learnerId: string | null) {
  return useQuery({
    queryKey: ["admin", "learner", learnerId],
    queryFn: async () => {
      const res = await adminApi.getLearnerById(learnerId as string);
      return res.data;
    },
    enabled: Boolean(learnerId),
  });
}

export function useVerifyLearnerKyc() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      learnerId,
      kycVerified,
    }: {
      learnerId: string;
      kycVerified: boolean;
    }) => {
      const res = await adminApi.verifyLearnerKyc(learnerId, kycVerified);
      return res.data;
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "learners"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "learner", variables.learnerId] });
    },
  });
}

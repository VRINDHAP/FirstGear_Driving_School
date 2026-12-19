"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { learnerApi } from "@/features/learner/api";
import type { LearnerProfileUpdate } from "@/features/learner/types";

export function useLearnerProfile() {
  return useQuery({
    queryKey: ["learner", "profile"],
    queryFn: async () => {
      const res = await learnerApi.getProfile();
      return res.data;
    },
  });
}

export function useUpdateLearnerProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: LearnerProfileUpdate) => {
      const res = await learnerApi.updateProfile(payload);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["learner", "profile"], data);
    },
  });
}

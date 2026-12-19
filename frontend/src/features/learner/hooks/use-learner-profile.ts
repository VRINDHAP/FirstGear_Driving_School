"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { learnerApi } from "@/features/learner/api";
import type { LearnerProfileUpdate, LearnerDocumentsPayload, LearnerProfile } from "@/features/learner/types";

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

export function useUploadDocuments() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: LearnerDocumentsPayload) => {
      const res = await learnerApi.saveDocuments(payload);
      return res.data as LearnerProfile;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["learner", "profile"], data);
    },
  });
}

export function useSaveSignature() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (digital_signature_url: string) => {
      const res = await learnerApi.saveSignature(digital_signature_url);
      return res.data as LearnerProfile;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["learner", "profile"], data);
    },
  });
}

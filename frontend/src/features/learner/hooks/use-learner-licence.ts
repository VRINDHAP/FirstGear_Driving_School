"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { learnerApi } from "@/features/learner/api";

export function useLearnerLicence() {
  return useQuery({
    queryKey: ["licences", "learner"],
    queryFn: async () => {
      const res = await learnerApi.getLicence();
      return res.data;
    },
  });
}

export function useSubmitLicenceReview() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      review_rating,
      review_text,
    }: {
      review_rating: number;
      review_text?: string;
    }) => {
      const res = await learnerApi.submitLicenceReview(review_rating, review_text);
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["licences", "learner"], data);
    },
  });
}

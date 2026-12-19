"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { learnerApi } from "@/features/learner/api";

export function useQuizQuestions(category?: string) {
  return useQuery({
    queryKey: ["quiz", "questions", category ?? "ALL"],
    queryFn: async () => {
      const res = await learnerApi.getQuizQuestions(category);
      return res.data;
    },
  });
}

export function useQuizAttempts() {
  return useQuery({
    queryKey: ["quiz", "attempts"],
    queryFn: async () => {
      const res = await learnerApi.getQuizAttempts();
      return res.data;
    },
  });
}

export function useSubmitQuiz() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      answers,
      duration_seconds,
    }: {
      answers: { question_id: string; selected_option: string }[];
      duration_seconds: number;
    }) => {
      const res = await learnerApi.submitQuiz(answers, duration_seconds);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["quiz", "attempts"] });
    },
  });
}

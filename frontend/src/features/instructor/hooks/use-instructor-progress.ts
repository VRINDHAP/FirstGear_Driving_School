"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";
import type { LessonProgressPayload } from "@/features/instructor/types";

export function useSubmitLessonProgress() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      lessonId,
      payload,
    }: {
      lessonId: string;
      payload: LessonProgressPayload;
    }) => {
      const res = await instructorApi.submitProgress(lessonId, payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["instructor", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["timetable", "instructor"] });
      void queryClient.invalidateQueries({ queryKey: ["instructor", "learners"] });
      void queryClient.invalidateQueries({ queryKey: ["instructor", "learner-history"] });
    },
  });
}

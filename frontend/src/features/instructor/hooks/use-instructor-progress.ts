"use client";

// Saving post-lesson notes completes the lesson, so many views must refresh.
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";
import type { LessonProgressPayload } from "@/features/instructor/types";

export function useSubmitLessonProgress() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ lessonId, payload }: { lessonId: string; payload: LessonProgressPayload }) => {
      const res = await instructorApi.submitProgress(lessonId, payload);
      return res.data;
    },
    onSuccess: () => {
      // Prefix match: refreshes dashboard, pending-notes, learners and learner-history at once.
      void queryClient.invalidateQueries({ queryKey: ["instructor"] });
      void queryClient.invalidateQueries({ queryKey: ["timetable", "instructor"] });
    },
  });
}

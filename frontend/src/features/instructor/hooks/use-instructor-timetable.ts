"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";

export function useInstructorTimetable(range?: { start?: string; end?: string }) {
  return useQuery({
    queryKey: ["timetable", "instructor", range?.start ?? "default", range?.end ?? "default"],
    queryFn: async () => {
      const res = await instructorApi.getTimetable(range);
      return res.data;
    },
  });
}

export function useStartLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (lessonId: string) => {
      const res = await instructorApi.startLesson(lessonId);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["instructor", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["timetable", "instructor"] });
    },
  });
}

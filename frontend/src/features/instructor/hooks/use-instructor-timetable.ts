"use client";

// Timetable + lesson lifecycle hooks (start a lesson).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";

export function useInstructorTimetable(range?: { start?: string; end?: string }) {
  return useQuery({
    queryKey: ["timetable", "instructor", range?.start ?? "default", range?.end ?? "default"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const res = await instructorApi.getTimetable(range);
      return res.data;
    },
  });
}

/** Lessons waiting for skill notes (running, or whose start window has opened). */
export function useNotesPendingLessons() {
  return useQuery({
    queryKey: ["instructor", "pending-notes"],
    queryFn: async () => {
      const res = await instructorApi.getPendingNotes();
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
    // A started lesson changes the dashboard, timetable and the "needs notes" list.
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["instructor"] });
      void queryClient.invalidateQueries({ queryKey: ["timetable", "instructor"] });
    },
  });
}

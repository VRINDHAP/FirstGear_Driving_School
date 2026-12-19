"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/features/admin/api";
import type {
  CreateLessonPayload,
  LessonStatus,
  ReassignLessonPayload,
} from "@/features/admin/types";

export function useAdminTimetable(filters: {
  instructorId?: string;
  vehicleId?: string;
  status?: LessonStatus | "all";
}) {
  return useQuery({
    queryKey: ["timetable", "admin", filters.instructorId || "", filters.vehicleId || "", filters.status || "all"],
    queryFn: async () => {
      const res = await adminApi.getTimetable(filters);
      return res.data;
    },
  });
}

export function useCreateAdminLesson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateLessonPayload) => {
      const res = await adminApi.createLesson(payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["timetable"] });
      void queryClient.invalidateQueries({ queryKey: ["lessons"] });
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
    },
  });
}

export function useReassignAdminLesson() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      lessonId,
      payload,
    }: {
      lessonId: string;
      payload: ReassignLessonPayload;
    }) => {
      const res = await adminApi.reassignLesson(lessonId, payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["timetable"] });
      void queryClient.invalidateQueries({ queryKey: ["lessons"] });
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
    },
  });
}

export function useToggleInstructorLeave() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      instructorId,
      isOnLeave,
      leaveNote,
    }: {
      instructorId: string;
      isOnLeave: boolean;
      leaveNote?: string | null;
    }) => {
      const res = await adminApi.toggleInstructorLeave(instructorId, isOnLeave, leaveNote);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["timetable"] });
    },
  });
}

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { learnerApi } from "@/features/learner/api";
import type { BookLessonPayload } from "@/features/learner/types";

export function useAvailableSlots(
  date: string,
  vehicleType: "CAR" | "SCOOTER",
  femaleOnly: boolean
) {
  return useQuery({
    queryKey: ["slots", date, vehicleType, femaleOnly],
    enabled: Boolean(date),
    queryFn: async () => {
      const res = await learnerApi.getSlots(date, vehicleType, femaleOnly);
      return res.data;
    },
  });
}

export function useBookLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: BookLessonPayload) => {
      const res = await learnerApi.bookLesson(payload);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lessons", "learner"] });
      queryClient.invalidateQueries({ queryKey: ["learner", "dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["slots"] });
    },
  });
}

export function useCancelLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => {
      const res = await learnerApi.cancelLesson(id, reason);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lessons", "learner"] });
      queryClient.invalidateQueries({ queryKey: ["learner", "dashboard"] });
    },
  });
}

export function useRescheduleLesson() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      start_time,
      duration_mins,
    }: {
      id: string;
      start_time: string;
      duration_mins?: number;
    }) => {
      const res = await learnerApi.rescheduleLesson(id, start_time, duration_mins);
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["lessons", "learner"] });
      queryClient.invalidateQueries({ queryKey: ["slots"] });
    },
  });
}

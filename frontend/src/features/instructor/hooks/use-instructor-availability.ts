"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";
import type { AvailabilityUpdateRequest } from "@/features/instructor/types";

export function useUpdateAvailability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: AvailabilityUpdateRequest) => {
      const res = await instructorApi.updateAvailability(payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["instructor", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["timetable", "instructor"] });
    },
  });
}

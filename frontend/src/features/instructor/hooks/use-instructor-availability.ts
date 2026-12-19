"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";
import type { AvailabilityUpdateRequest } from "@/features/instructor/types";

/** Toggle sick leave. Refreshes the dashboard (lessons can't be started while on leave). */
export function useUpdateAvailability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: AvailabilityUpdateRequest) => {
      const res = await instructorApi.updateAvailability(payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["instructor"] });
      void queryClient.invalidateQueries({ queryKey: ["timetable", "instructor"] });
    },
  });
}

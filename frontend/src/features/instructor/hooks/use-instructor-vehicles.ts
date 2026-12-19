"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { instructorApi } from "@/features/instructor/api";
import type { ReportBreakdownPayload } from "@/features/instructor/types";

/** Fleet list; vehicles the instructor teaches in today come first (sorted by the server). */
export function useInstructorVehicles() {
  return useQuery({
    queryKey: ["vehicles", "instructor"],
    queryFn: async () => {
      const res = await instructorApi.getVehicles();
      return res.data;
    },
  });
}

export function useReportBreakdown() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ vehicleId, payload }: { vehicleId: string; payload: ReportBreakdownPayload }) => {
      const res = await instructorApi.reportBreakdown(vehicleId, payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      void queryClient.invalidateQueries({ queryKey: ["instructor"] });
      void queryClient.invalidateQueries({ queryKey: ["timetable", "instructor"] });
    },
  });
}

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/features/admin/api";
import type { LicenceStage, UpdateLicencePayload } from "@/features/admin/types";

export function useAdminLicences(filters: { stage?: LicenceStage | "all"; search?: string }) {
  return useQuery({
    queryKey: ["licences", "admin", filters.stage || "all", filters.search || ""],
    queryFn: async () => {
      const res = await adminApi.getLicences(filters);
      return res.data;
    },
  });
}

export function useUpdateAdminLicence() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      licenceId,
      payload,
    }: {
      licenceId: string;
      payload: UpdateLicencePayload;
    }) => {
      const res = await adminApi.updateLicence(licenceId, payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["licences"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    },
  });
}

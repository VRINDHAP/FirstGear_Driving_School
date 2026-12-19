"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/features/admin/api";
import type {
  EnquirySource,
  EnquiryStatus,
  UpdateEnquiryPayload,
} from "@/features/admin/types";

export function useAdminEnquiries(filters: {
  status?: EnquiryStatus | "all";
  source?: EnquirySource | "all";
  search?: string;
}) {
  return useQuery({
    queryKey: ["admin", "enquiries", filters.status || "all", filters.source || "all", filters.search || ""],
    queryFn: async () => {
      const res = await adminApi.getEnquiries(filters);
      return res.data;
    },
  });
}

export function useUpdateAdminEnquiry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      enquiryId,
      payload,
    }: {
      enquiryId: string;
      payload: UpdateEnquiryPayload;
    }) => {
      const res = await adminApi.updateEnquiry(enquiryId, payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["admin", "enquiries"] });
    },
  });
}

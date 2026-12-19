"use client";

import { useQuery } from "@tanstack/react-query";
import { parentApi } from "@/features/parent/api";
import type { LinkedChildSummary } from "@/features/parent/types";

export function useParentChildren() {
  return useQuery<LinkedChildSummary[]>({
    queryKey: ["parent", "children"],
    queryFn: async () => {
      const res = await parentApi.getChildren();
      return res.data;
    },
  });
}

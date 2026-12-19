"use client";

import { useQuery } from "@tanstack/react-query";
import { parentApi } from "@/features/parent/api";

export function useParentChildren() {
  return useQuery({
    queryKey: ["parent", "children"],
    queryFn: async () => {
      const res = await parentApi.getChildren();
      return res.data;
    },
  });
}

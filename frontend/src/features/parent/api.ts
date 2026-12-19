import { apiRequest } from "@/lib/api-client";
import type { LinkedChildSummary } from "@/features/parent/types";

export const parentApi = {
  getChildren: () => apiRequest<LinkedChildSummary[]>("/parent/children"),
};

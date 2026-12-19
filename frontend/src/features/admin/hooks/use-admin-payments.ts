"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/features/admin/api";
import type {
  CreateInvoicePayload,
  InvoiceStatus,
  RecordPaymentPayload,
} from "@/features/admin/types";

export function useAdminInvoices(filters: { status?: InvoiceStatus | "all"; search?: string }) {
  return useQuery({
    queryKey: ["invoices", "admin", filters.status || "all", filters.search || ""],
    queryFn: async () => {
      const res = await adminApi.getInvoices(filters);
      return res.data;
    },
  });
}

export function useCreateAdminInvoice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: CreateInvoicePayload) => {
      const res = await adminApi.createInvoice(payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
      void queryClient.invalidateQueries({ queryKey: ["payments"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "learners"] });
      void queryClient.invalidateQueries({ queryKey: ["staff", "dashboard"] });
    },
  });
}

export function useRecordAdminPayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      invoiceId,
      payload,
    }: {
      invoiceId: string;
      payload: RecordPaymentPayload;
    }) => {
      const res = await adminApi.recordPayment(invoiceId, payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["invoices"] });
      void queryClient.invalidateQueries({ queryKey: ["payments"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "learners"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dues"] });
      void queryClient.invalidateQueries({ queryKey: ["staff", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["staff", "payments"] });
    },
  });
}

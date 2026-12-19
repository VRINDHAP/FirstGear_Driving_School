"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/features/admin/api";

export function useAdminPayroll(month: string) {
  return useQuery({
    queryKey: ["payroll", month],
    queryFn: async () => {
      const res = await adminApi.getPayroll(month);
      return res.data;
    },
    enabled: Boolean(month),
  });
}

export function useGeneratePayroll() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (month: string) => {
      const res = await adminApi.generatePayroll(month);
      return res.data;
    },
    onSuccess: (_data, month) => {
      void queryClient.invalidateQueries({ queryKey: ["payroll", month] });
    },
  });
}

export function useUpdatePayrollStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      payrollId,
      status,
      deductions,
    }: {
      payrollId: string;
      status: "APPROVED" | "PAID";
      deductions?: number;
    }) => {
      const res = await adminApi.updatePayrollStatus(payrollId, { status, deductions });
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["payroll"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
      void queryClient.invalidateQueries({ queryKey: ["instructor", "payroll"] });
    },
  });
}

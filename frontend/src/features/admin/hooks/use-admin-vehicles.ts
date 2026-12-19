"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/features/admin/api";
import type {
  CreateVehicleLogPayload,
  TraceTrafficFinePayload,
  VehicleStatus,
} from "@/features/admin/types";

export function useAdminVehicles() {
  return useQuery({
    queryKey: ["vehicles"],
    queryFn: async () => {
      const res = await adminApi.getVehicles();
      return res.data;
    },
  });
}

export function useUpdateVehicleStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ vehicleId, status }: { vehicleId: string; status: VehicleStatus }) => {
      const res = await adminApi.updateVehicleStatus(vehicleId, status);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    },
  });
}

export function useAddVehicleLog() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      vehicleId,
      payload,
    }: {
      vehicleId: string;
      payload: CreateVehicleLogPayload;
    }) => {
      const res = await adminApi.addVehicleLog(vehicleId, payload);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    },
  });
}

export function useReassignBreakdown() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      vehicleId,
      replacementVehicleId,
    }: {
      vehicleId: string;
      replacementVehicleId?: string;
    }) => {
      const res = await adminApi.reassignBreakdown(vehicleId, replacementVehicleId);
      return res.data;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["vehicles"] });
      void queryClient.invalidateQueries({ queryKey: ["timetable"] });
      void queryClient.invalidateQueries({ queryKey: ["lessons"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "dashboard"] });
    },
  });
}

export function useTraceTrafficFine() {
  return useMutation({
    mutationFn: async (payload: TraceTrafficFinePayload) => {
      const res = await adminApi.traceTrafficFine(payload);
      return res.data;
    },
  });
}

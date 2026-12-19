"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authApi } from "@/features/auth/api";
import type { LoginRequest, RegisterRequest } from "@/features/auth/types";
import { getAccessToken, saveAuthSession } from "@/lib/auth";

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: LoginRequest) => {
      const res = await authApi.login(payload);
      return res.data;
    },
    onSuccess: (data) => {
      saveAuthSession(data.access_token, data.user.role, data.refresh_token);
      queryClient.setQueryData(["auth", "me"], data.user);
    },
  });
}

export function useRegister() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: RegisterRequest) => {
      const res = await authApi.register(payload);
      return res.data;
    },
    onSuccess: (data) => {
      saveAuthSession(data.access_token, data.user.role, data.refresh_token);
      queryClient.setQueryData(["auth", "me"], data.user);
    },
  });
}

export function useCurrentUser() {
  const hasToken = typeof window !== "undefined" && Boolean(getAccessToken());

  return useQuery({
    queryKey: ["auth", "me"],
    enabled: hasToken,
    retry: false,
    queryFn: async () => {
      const res = await authApi.me();
      return res.data;
    },
  });
}

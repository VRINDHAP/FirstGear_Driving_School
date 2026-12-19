import { apiRequest } from "@/lib/api-client";
import type { UserPublic } from "@/types/shared";
import type {
  LoginRequest,
  RegisterRequest,
  TokenResponse,
} from "@/features/auth/types";

export const authApi = {
  login: (payload: LoginRequest) =>
    apiRequest<TokenResponse>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  register: (payload: RegisterRequest) =>
    apiRequest<TokenResponse>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  me: () => apiRequest<UserPublic>("/auth/me"),
};

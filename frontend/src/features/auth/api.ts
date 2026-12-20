import { apiRequest } from "@/lib/api-client";
import type { GenderType, UserPublic } from "@/types/shared";
import type {
  LoginRequest,
  RegisterRequest,
  TokenResponse,
} from "@/features/auth/types";

export interface TeamProfileMeta {
  id: string;
  staff_kind: "INSTRUCTOR" | "OFFICE";
  shift: "MORNING" | "EVENING" | "FULL_DAY";
  can_teach_car: boolean;
  can_teach_scooter: boolean;
  hourly_rate: number;
  is_on_leave: boolean;
  leave_note: string | null;
}

export interface AccountProfile extends UserPublic {
  created_at: string | null;
  team_profile: TeamProfileMeta | null;
}

export interface UpdateAccountProfilePayload {
  full_name?: string;
  phone?: string;
  gender?: GenderType;
}

export interface ChangePasswordPayload {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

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

  getProfile: () => apiRequest<AccountProfile>("/auth/profile"),

  updateProfile: (payload: UpdateAccountProfilePayload) =>
    apiRequest<AccountProfile>("/auth/profile", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  changePassword: (payload: ChangePasswordPayload) =>
    apiRequest<{ message: string }>("/auth/profile/password", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

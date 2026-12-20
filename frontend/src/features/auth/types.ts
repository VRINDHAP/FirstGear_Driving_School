import type { GenderType, UserPublic } from "@/types/shared";

export type PublicSignupRole = "LEARNER" | "PARENT";

export interface LoginRequest {
  /** Unique email address used as the sole login identifier. */
  email: string;
  password: string;
}

export interface RegisterRequest {
  full_name: string;
  email: string;
  phone: string;
  password: string;
  confirm_password: string;
  role: PublicSignupRole;
  gender: GenderType;
  child_email?: string | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: UserPublic;
}

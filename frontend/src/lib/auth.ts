import type { UserRole } from "@/types/shared";

const TOKEN_KEY = "fg_access_token";
const REFRESH_KEY = "fg_refresh_token";
const ROLE_KEY = "fg_user_role";

export function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(REFRESH_KEY);
}

export function saveAuthSession(token: string, role: UserRole, refreshToken?: string): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(TOKEN_KEY, token);
  if (refreshToken) localStorage.setItem(REFRESH_KEY, refreshToken);
  localStorage.setItem(ROLE_KEY, role);
  document.cookie = `fg_role=${role}; path=/; SameSite=Lax`;
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_KEY);
  localStorage.removeItem(ROLE_KEY);
  document.cookie = "fg_role=; path=/; max-age=0";
}

export function getPortalHomeByRole(role: UserRole): string {
  switch (role) {
    case "ADMIN":
      return "/admin/dashboard";
    case "INSTRUCTOR":
      return "/instructor/dashboard";
    case "STAFF":
      return "/staff/dashboard";
    case "LEARNER":
      return "/learner/dashboard";
    case "PARENT":
      return "/parent/dashboard";
  }
}

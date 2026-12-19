import {
  clearAuthSession,
  getAccessToken,
  getRefreshToken,
  saveAuthSession,
} from "@/lib/auth";
import type { ApiResponse, UserPublic } from "@/types/shared";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

let refreshPromise: Promise<string | null> | null = null;

async function trySilentRefresh(): Promise<string | null> {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refresh_token: refreshToken }),
        });
        if (!res.ok) return null;
        const payload = (await res.json()) as ApiResponse<{
          access_token: string;
          refresh_token: string;
          user: UserPublic;
        }>;
        saveAuthSession(
          payload.data.access_token,
          payload.data.user.role,
          payload.data.refresh_token
        );
        return payload.data.access_token;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }

  return refreshPromise;
}

const SKIP_REFRESH_PATHS = ["/auth/login", "/auth/register", "/auth/refresh"];

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  hasRetried = false
): Promise<ApiResponse<T>> {
  const token = getAccessToken();
  const headers = new Headers(options.headers);

  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (
    response.status === 401 &&
    !hasRetried &&
    !SKIP_REFRESH_PATHS.some((p) => path.startsWith(p))
  ) {
    const newToken = await trySilentRefresh();
    if (newToken) {
      return apiRequest<T>(path, options, true);
    }
    clearAuthSession();
    if (typeof window !== "undefined" && !window.location.pathname.startsWith("/login")) {
      window.location.href = "/login";
    }
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail =
      payload?.detail ?? payload?.error?.detail ?? `Request failed (${response.status})`;
    throw new ApiError(response.status, detail);
  }

  return payload as ApiResponse<T>;
}

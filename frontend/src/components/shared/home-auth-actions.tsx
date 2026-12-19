"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { clearAuthSession, getAccessToken, getPortalHomeByRole } from "@/lib/auth";
import type { UserRole } from "@/types/shared";

function readRoleFromCookie(): UserRole | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)fg_role=([^;]+)/);
  const val = match?.[1];
  if (
    val === "ADMIN" ||
    val === "INSTRUCTOR" ||
    val === "STAFF" ||
    val === "LEARNER" ||
    val === "PARENT"
  ) {
    return val;
  }
  return null;
}

/**
 * Auth-aware action buttons for the front page navbar.
 * Clicking the home logo NEVER signs the user out — only clicking "Sign out" does.
 */
export function HomeAuthActions() {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<UserRole | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const token = getAccessToken();
    const savedRole = (localStorage.getItem("fg_user_role") as UserRole | null) || readRoleFromCookie();
    if (token && savedRole) {
      setRole(savedRole);
    } else {
      setRole(null);
    }
  }, []);

  const handleSignOut = () => {
    clearAuthSession();
    queryClient.clear();
    setRole(null);
  };

  if (mounted && role) {
    return (
      <div className="flex items-center gap-2.5">
        <Link
          href={getPortalHomeByRole(role)}
          prefetch={true}
          className="fg-press inline-flex h-9 items-center justify-center rounded-lg bg-zinc-950 px-4 text-sm font-medium text-white hover:bg-zinc-800"
        >
          Open Portal
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          className="fg-press inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      <Link
        href="/login"
        prefetch={true}
        className="fg-press inline-flex h-9 items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-900 hover:bg-zinc-100"
      >
        Sign in
      </Link>
      <Link
        href="/register"
        prefetch={true}
        className="fg-press hidden h-9 items-center justify-center rounded-lg bg-zinc-950 px-4 text-sm font-medium text-white hover:bg-zinc-800 sm:inline-flex"
      >
        Get started
      </Link>
    </div>
  );
}

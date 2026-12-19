"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { clearAuthSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

export interface PortalNavItem {
  label: string;
  href: string;
}

interface PortalShellProps {
  portalTitle: string;
  portalBadge: string;
  navItems: PortalNavItem[];
  children: React.ReactNode;
}

/** Crisp minimal monochrome FirstGear steering mark. */
function FirstGearMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="28" height="28" rx="8" fill="#09090B" />
      <circle cx="14" cy="14" r="7.5" stroke="#FFFFFF" strokeWidth="1.8" />
      <circle cx="14" cy="14" r="2" fill="#FFFFFF" />
      <path d="M6.8 12.6L12 13.6M21.2 12.6L16 13.6M14 16V21.2" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

export function PortalShell({
  portalTitle,
  portalBadge,
  navItems,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const handleSignOut = () => {
    clearAuthSession();
    queryClient.clear();
    router.push("/login");
  };

  return (
    <div className="min-h-screen bg-zinc-50 md:flex">
      <aside className="flex w-full flex-col border-b border-zinc-200 bg-white md:sticky md:top-0 md:h-screen md:w-64 md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <Link href="/" className="flex items-center gap-2.5 group">
            <FirstGearMark />
            <div>
              <p className="text-sm font-bold tracking-tight text-zinc-950 leading-none">
                FirstGear
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-zinc-500">{portalTitle}</p>
            </div>
          </Link>
          <span className="rounded-full border border-zinc-900 bg-zinc-950 px-2.5 py-0.5 text-[11px] font-semibold text-white">
            {portalBadge}
          </span>
        </div>

        <nav className="flex flex-1 gap-1 overflow-x-auto p-3 md:flex-col">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                className={cn(
                  "fg-press whitespace-nowrap rounded-lg px-3.5 py-2.5 text-sm font-medium transition-all duration-150",
                  isActive
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden border-t border-zinc-200 p-3 md:block">
          <button
            type="button"
            onClick={handleSignOut}
            className="fg-press flex w-full items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium text-zinc-600 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-950"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <main className="flex-1 px-5 py-6 md:px-10 md:py-10">
        <div className="mx-auto w-full max-w-6xl">{children}</div>
      </main>
    </div>
  );
}

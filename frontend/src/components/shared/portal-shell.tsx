"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarDays,
  Car,
  CheckSquare,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  IdCard,
  LayoutGrid,
  LogOut,
  Menu,
  Search,
  UserPlus,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { clearAuthSession } from "@/lib/auth";
import { cn } from "@/lib/utils";

export interface PortalNavItem {
  label: string;
  href: string;
  description?: string;
}

interface PortalShellProps {
  portalTitle: string;
  portalBadge: string;
  navItems: PortalNavItem[];
  /** Optional callback triggered on menu hover/focus to prefetch TanStack Query data. */
  onPrefetchRoute?: (href: string) => void;
  children: React.ReactNode;
}

/** Crisp minimal monochrome FirstGear steering mark. */
function FirstGearMark() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true" className="shrink-0">
      <rect width="28" height="28" rx="8" fill="#09090B" />
      <circle cx="14" cy="14" r="7.5" stroke="#FFFFFF" strokeWidth="1.8" />
      <circle cx="14" cy="14" r="2" fill="#FFFFFF" />
      <path
        d="M6.8 12.6L12 13.6M21.2 12.6L16 13.6M14 16V21.2"
        stroke="#FFFFFF"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Picks a crisp icon automatically from the route path so every portal menu is scannable. */
function iconForHref(href: string): LucideIcon {
  const path = href.toLowerCase();
  if (path.includes("dashboard")) return LayoutGrid;
  if (path.includes("timetable") || path.includes("schedule") || path.includes("booking"))
    return CalendarDays;
  if (path.includes("progress")) return ClipboardCheck;
  if (path.includes("breakdown")) return AlertTriangle;
  if (path.includes("vehicle")) return Car;
  if (path.includes("licence")) return IdCard;
  if (path.includes("payroll")) return Wallet;
  if (path.includes("payment")) return CreditCard;
  if (path.includes("enquir") || path.includes("admission")) return UserPlus;
  if (path.includes("learner") || path.includes("profile")) return Users;
  if (path.includes("quiz")) return BookOpen;
  if (path.includes("attendance")) return CheckSquare;
  if (path.includes("report")) return BarChart3;
  return LayoutGrid;
}

export function PortalShell({
  portalTitle,
  portalBadge,
  navItems,
  onPrefetchRoute,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");

  const activeItem = useMemo(
    () => navItems.find((item) => pathname === item.href) ?? navItems[0],
    [navItems, pathname]
  );

  const filteredItems = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return navItems;
    return navItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.description && item.description.toLowerCase().includes(q))
    );
  }, [navItems, quickQuery]);

  // Global Cmd/Ctrl+K shortcut for instant keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setQuickOpen(false);
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close overlays when route changes
  useEffect(() => {
    setMobileMenuOpen(false);
    setQuickOpen(false);
    setQuickQuery("");
  }, [pathname]);

  const handleSignOut = () => {
    clearAuthSession();
    queryClient.clear();
    router.push("/login");
  };

  // Primary items shown in the mobile bottom thumb-bar
  const mobileBarItems = navItems.slice(0, 4);

  return (
    <div className="min-h-screen bg-zinc-50 md:flex">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:sticky md:top-0 md:flex md:h-screen md:w-64 md:shrink-0 md:flex-col md:border-r md:border-zinc-200 md:bg-white">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <Link href="/" prefetch={true} className="flex items-center gap-2.5">
            <FirstGearMark />
            <div>
              <p className="text-sm font-bold leading-none tracking-tight text-zinc-950">
                FirstGear
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-zinc-500">{portalTitle}</p>
            </div>
          </Link>
          <span className="rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-[11px] font-semibold text-zinc-800">
            {portalBadge}
          </span>
        </div>

        {/* Quick Jump Trigger inside Sidebar */}
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={() => setQuickOpen(true)}
            className="fg-press flex w-full items-center justify-between rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-500 hover:border-zinc-300 hover:text-zinc-900"
          >
            <span className="flex items-center gap-2">
              <Search className="h-3.5 w-3.5" />
              Quick jump…
            </span>
            <kbd className="rounded border border-zinc-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
              ⌘K
            </kbd>
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Portal menu">
          <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
            Menu
          </p>
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = iconForHref(item.href);
            const isUrgent = item.href.toLowerCase().includes("breakdown");

            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onMouseEnter={() => onPrefetchRoute?.(item.href)}
                onFocus={() => onPrefetchRoute?.(item.href)}
                className={cn(
                  "fg-press group flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-100",
                  isActive
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
                )}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive
                        ? "text-white"
                        : isUrgent
                          ? "text-red-600"
                          : "text-zinc-400 group-hover:text-zinc-900"
                    )}
                  />
                  <span>{item.label}</span>
                </span>
                {isActive && <ChevronRight className="h-3.5 w-3.5 text-zinc-400" />}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-zinc-200 p-3">
          <button
            type="button"
            onClick={handleSignOut}
            className="fg-press flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
          >
            <LogOut className="h-4 w-4 text-zinc-400" />
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Context Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-zinc-200 bg-white/95 px-4 backdrop-blur-sm md:px-10">
          <div className="flex items-center gap-2.5">
            <Link href="/" prefetch={true} className="md:hidden">
              <FirstGearMark />
            </Link>
            <div className="flex items-center gap-1.5 text-sm">
              <span className="hidden font-medium text-zinc-400 sm:inline">{portalTitle}</span>
              <ChevronRight className="hidden h-3.5 w-3.5 text-zinc-300 sm:inline" />
              <span className="font-semibold text-zinc-950">
                {activeItem?.label ?? portalTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setQuickOpen(true)}
              aria-label="Open quick menu"
              className="fg-press inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-600 hover:border-zinc-300 hover:text-zinc-950"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Menu</span>
              <kbd className="hidden rounded border border-zinc-200 bg-zinc-50 px-1 py-0.5 font-mono text-[10px] text-zinc-500 sm:inline">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="fg-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation drawer"
              className="fg-press inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Page Content (extra bottom padding on mobile for thumb-bar) */}
        <main className="flex-1 px-4 py-6 pb-24 md:px-10 md:py-10 md:pb-12">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>

      {/* Mobile Bottom Thumb-Bar */}
      <nav
        aria-label="Quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-zinc-200 bg-white/95 px-2 py-1.5 backdrop-blur-sm md:hidden"
      >
        {mobileBarItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = iconForHref(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onTouchStart={() => onPrefetchRoute?.(item.href)}
              className={cn(
                "fg-press flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium",
                isActive ? "text-zinc-950" : "text-zinc-500"
              )}
            >
              <span
                className={cn(
                  "flex h-7 w-11 items-center justify-center rounded-full",
                  isActive ? "bg-zinc-950 text-white" : "bg-transparent"
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <span className="max-w-[72px] truncate">{item.label.split(" ")[0]}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="fg-press flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[11px] font-medium text-zinc-500"
        >
          <span className="flex h-7 w-11 items-center justify-center rounded-full">
            <Menu className="h-4 w-4" />
          </span>
          <span>More</span>
        </button>
      </nav>

      {/* Mobile Full Menu Sheet */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40 md:hidden">
          <div
            className="flex-1"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="rounded-t-2xl border-t border-zinc-200 bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <p className="text-base font-bold text-zinc-950">{portalTitle}</p>
                <p className="text-xs text-zinc-500">Choose where to go</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {navItems.map((item) => {
                const isActive = pathname === item.href;
                const Icon = iconForHref(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch={true}
                    className={cn(
                      "fg-press flex items-center gap-2.5 rounded-xl border p-3 text-sm font-medium",
                      isActive
                        ? "border-zinc-950 bg-zinc-950 text-white"
                        : "border-zinc-200 bg-white text-zinc-900"
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="fg-press mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 py-3 text-sm font-medium text-zinc-700"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      )}

      {/* Quick Jump Command Palette (⌘K) */}
      {quickOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-20"
          onClick={() => setQuickOpen(false)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-zinc-200 px-4 py-3">
              <Search className="h-4 w-4 text-zinc-400" />
              <input
                type="text"
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder={`Jump inside ${portalTitle}…`}
                className="w-full bg-transparent text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setQuickOpen(false)}
                className="rounded border border-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-500"
              >
                ESC
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto p-2">
              {filteredItems.length === 0 ? (
                <p className="py-6 text-center text-sm text-zinc-500">No matching menu item.</p>
              ) : (
                filteredItems.map((item) => {
                  const Icon = iconForHref(item.href);
                  const isActive = pathname === item.href;
                  return (
                    <button
                      key={item.href}
                      type="button"
                      onMouseEnter={() => onPrefetchRoute?.(item.href)}
                      onClick={() => router.push(item.href)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors",
                        isActive
                          ? "bg-zinc-950 text-white"
                          : "text-zinc-800 hover:bg-zinc-100"
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </span>
                      <ChevronRight className="h-3.5 w-3.5 opacity-50" />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { PortalShell, type PortalNavItem } from "@/components/shared/portal-shell";
import { instructorApi } from "@/features/instructor/api";

const INSTRUCTOR_NAV: PortalNavItem[] = [
  { label: "Dashboard", href: "/instructor/dashboard", description: "Today's lessons and shift status" },
  { label: "My Timetable", href: "/instructor/timetable", description: "Day & week driving calendar" },
  { label: "Progress Notes", href: "/instructor/progress-notes", description: "Rate learner driving skills" },
  { label: "Learners", href: "/instructor/learners", description: "Search history and weak skills" },
  { label: "Breakdowns", href: "/instructor/breakdowns", description: "Report urgent vehicle issues" },
  { label: "My Earnings", href: "/instructor/payroll", description: "Hours taught and monthly pay" },
  { label: "Profile", href: "/instructor/profile", description: "Account details and password" },
];

/**
 * Instructor layout wrapper that prefetches TanStack Query data on menu hover/touch,
 * making tab switching virtually instantaneous.
 */
export function InstructorShell({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const handlePrefetch = useCallback(
    (href: string) => {
      if (href === "/instructor/dashboard") {
        void queryClient.prefetchQuery({
          queryKey: ["instructor", "dashboard"],
          queryFn: async () => (await instructorApi.getDashboard()).data,
        });
      } else if (href === "/instructor/timetable") {
        void queryClient.prefetchQuery({
          queryKey: ["timetable", "instructor", "default", "default"],
          queryFn: async () => (await instructorApi.getTimetable()).data,
        });
      } else if (href === "/instructor/progress-notes") {
        void queryClient.prefetchQuery({
          queryKey: ["instructor", "pending-notes"],
          queryFn: async () => (await instructorApi.getPendingNotes()).data,
        });
      } else if (href === "/instructor/learners") {
        void queryClient.prefetchQuery({
          queryKey: ["instructor", "learners", ""],
          queryFn: async () => (await instructorApi.searchLearners("")).data,
        });
      } else if (href === "/instructor/breakdowns") {
        void queryClient.prefetchQuery({
          queryKey: ["vehicles", "instructor"],
          queryFn: async () => (await instructorApi.getVehicles()).data,
        });
      } else if (href === "/instructor/payroll") {
        void queryClient.prefetchQuery({
          queryKey: ["instructor", "payroll"],
          queryFn: async () => (await instructorApi.getPayroll()).data,
        });
      } else if (href === "/instructor/profile") {
        void queryClient.prefetchQuery({
          queryKey: ["auth", "profile"],
          queryFn: async () => {
            const { authApi } = await import("@/features/auth/api");
            return (await authApi.getProfile()).data;
          },
        });
      }
    },
    [queryClient]
  );

  return (
    <PortalShell
      portalTitle="Instructor Portal"
      portalBadge="Tutor"
      navItems={INSTRUCTOR_NAV}
      onPrefetchRoute={handlePrefetch}
    >
      {children}
    </PortalShell>
  );
}

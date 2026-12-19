import { PortalShell, type PortalNavItem } from "@/components/shared/portal-shell";

const INSTRUCTOR_NAV: PortalNavItem[] = [
  { label: "Dashboard", href: "/instructor/dashboard" },
  { label: "My Timetable", href: "/instructor/timetable" },
  { label: "Progress Notes", href: "/instructor/progress-notes" },
  { label: "Learners & History", href: "/instructor/learners" },
  { label: "Report Breakdown", href: "/instructor/breakdowns" },
  { label: "My Hours & Pay", href: "/instructor/payroll" },
];

export default function InstructorLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell portalTitle="Instructor Portal" portalBadge="Surya" navItems={INSTRUCTOR_NAV}>
      {children}
    </PortalShell>
  );
}

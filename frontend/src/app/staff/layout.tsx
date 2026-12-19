import { PortalShell, type PortalNavItem } from "@/components/shared/portal-shell";

const STAFF_NAV: PortalNavItem[] = [
  { label: "Dashboard", href: "/staff/dashboard" },
  { label: "Enquiries", href: "/staff/enquiries" },
  { label: "Admissions", href: "/staff/admissions" },
  { label: "Learners", href: "/staff/learners" },
  { label: "Timetable", href: "/staff/timetable" },
  { label: "Progress Notes", href: "/staff/progress-notes" },
  { label: "Licence Tracking", href: "/staff/licence-tracking" },
  { label: "Report Breakdown", href: "/staff/breakdowns" },
  { label: "Payments", href: "/staff/payments" },
];

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell portalTitle="Staff / Tutor Portal" portalBadge="Member 2" navItems={STAFF_NAV}>
      {children}
    </PortalShell>
  );
}

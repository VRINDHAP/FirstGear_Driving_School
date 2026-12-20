import { PortalShell, type PortalNavItem } from "@/components/shared/portal-shell";

const STAFF_NAV: PortalNavItem[] = [
  { label: "Dashboard", href: "/staff/dashboard" },
  { label: "Enquiries", href: "/staff/enquiries" },
  { label: "Admissions", href: "/staff/admissions" },
  { label: "Learners", href: "/staff/learners" },
  { label: "Timetable", href: "/staff/timetable" },
  { label: "Vehicles", href: "/staff/vehicles" },
  { label: "Licence Tracking", href: "/staff/licence-tracking" },
  { label: "Payments", href: "/staff/payments" },
];

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell
      portalTitle="Staff"
      portalBadge="Office"
      navItems={STAFF_NAV}
      profileHref="/staff/profile"
    >
      {children}
    </PortalShell>
  );
}

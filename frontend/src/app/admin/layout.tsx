import { PortalShell, type PortalNavItem } from "@/components/shared/portal-shell";

const ADMIN_NAV: PortalNavItem[] = [
  { label: "Dashboard", href: "/admin/dashboard" },
  { label: "Enquiries", href: "/admin/enquiries" },
  { label: "Learners", href: "/admin/learners" },
  { label: "Timetable", href: "/admin/timetable" },
  { label: "Vehicles & Fleet", href: "/admin/vehicles" },
  { label: "RTO Licences", href: "/admin/licences" },
  { label: "Payments & GST", href: "/admin/payments" },
  { label: "Instructor Payroll", href: "/admin/payroll" },
  { label: "Reports", href: "/admin/reports" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell
      portalTitle="Owner / Admin Portal"
      portalBadge="Admin"
      navItems={ADMIN_NAV}
      profileHref="/admin/profile"
    >
      {children}
    </PortalShell>
  );
}

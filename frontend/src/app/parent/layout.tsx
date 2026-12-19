import { PortalShell, type PortalNavItem } from "@/components/shared/portal-shell";

const PARENT_NAV: PortalNavItem[] = [
  { label: "Dashboard", href: "/parent/dashboard" },
  { label: "Learner Profile", href: "/parent/learner-profile" },
  { label: "Schedule", href: "/parent/schedule" },
  { label: "Attendance", href: "/parent/attendance" },
  { label: "Progress & Quiz", href: "/parent/progress" },
  { label: "RTO Licence", href: "/parent/licence" },
  { label: "Payments & Receipts", href: "/parent/payments" },
];

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell portalTitle="Parent / Guardian Portal" portalBadge="Member 4" navItems={PARENT_NAV}>
      {children}
    </PortalShell>
  );
}

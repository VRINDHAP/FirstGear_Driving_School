import { PortalShell, type PortalNavItem } from "@/components/shared/portal-shell";

const LEARNER_NAV: PortalNavItem[] = [
  { label: "Dashboard", href: "/learner/dashboard" },
  { label: "Profile & KYC", href: "/learner/profile" },
  { label: "Book a Lesson", href: "/learner/booking" },
  { label: "My Schedule", href: "/learner/schedule" },
  { label: "My Progress", href: "/learner/progress" },
  { label: "Road Sign Quiz", href: "/learner/road-sign-quiz" },
  { label: "RTO Licence", href: "/learner/licence" },
  { label: "Payments & Bills", href: "/learner/payments" },
];

export default function LearnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <PortalShell portalTitle="Learner Portal" portalBadge="Member 3" navItems={LEARNER_NAV}>
      {children}
    </PortalShell>
  );
}

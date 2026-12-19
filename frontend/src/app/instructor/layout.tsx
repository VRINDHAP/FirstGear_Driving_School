import { InstructorShell } from "@/features/instructor/components/instructor-shell";

export default function InstructorLayout({ children }: { children: React.ReactNode }) {
  return <InstructorShell>{children}</InstructorShell>;
}

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

const PORTALS = [
  {
    title: "Admin Portal",
    owner: "Member 1",
    href: "/admin/dashboard",
    description:
      "Owner analytics, enquiries CRM, fleet & breakdown reassignment, traffic fine tracing, RTO pipeline, GST invoicing, and instructor payroll.",
  },
  {
    title: "Staff / Tutor Portal",
    owner: "Member 2",
    href: "/staff/dashboard",
    description:
      "Mobile-first instructor schedule, post-lesson skill notes, urgent car breakdown reporting, admissions conversion, and RTO tracking.",
  },
  {
    title: "Learner Portal",
    owner: "Member 3",
    href: "/learner/dashboard",
    description:
      "Self-book & reschedule lessons (3h cancellation rule), upload KYC & digital signature, road-sign mock quiz, licence milestones, and GST bills.",
  },
  {
    title: "Parent Portal",
    owner: "Member 4",
    href: "/parent/dashboard",
    description:
      "Monitor linked child's schedule, attendance, lesson-by-lesson skill ratings, RTO licence countdowns, and transparent fee dues.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-6 py-16">
      <div className="mb-10 space-y-3 text-center">
        <Badge variant="secondary">Pune • 12 Dual-Control Cars • 6 Scooters • 10 Instructors</Badge>
        <h1 className="text-4xl font-bold tracking-tight text-slate-900">
          FirstGear Driving School Management System
        </h1>
        <p className="mx-auto max-w-2xl text-slate-600">
          One unified software platform connecting enquiries, smart conflict-free scheduling,
          skill tracking, RTO licence pipelines, fleet breakdowns, and GST billing.
        </p>
        <div className="pt-2">
          <Link
            href="/login"
            className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            Sign In to Your Portal
          </Link>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {PORTALS.map((portal) => (
          <Link key={portal.href} href={portal.href} className="group block">
            <Card className="h-full transition-shadow group-hover:shadow-md">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>{portal.title}</CardTitle>
                  <Badge variant="outline">{portal.owner}</Badge>
                </div>
                <CardDescription>{portal.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <span className="text-sm font-medium text-primary group-hover:underline">
                  Open {portal.title} →
                </span>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </main>
  );
}

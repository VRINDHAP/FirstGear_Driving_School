import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function InstructorDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Instructor Dashboard
        </h1>
        <p className="text-sm text-slate-500">
          Surya — Today&apos;s driving lessons, home pick-up addresses, leave toggle, and monthly hours taught.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Today&apos;s Lessons</CardDescription>
            <CardTitle className="tabular-nums">0 Scheduled</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Completed (This Month)</CardDescription>
            <CardTitle className="tabular-nums">0 Lessons</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Hours Taught (Month)</CardDescription>
            <CardTitle className="tabular-nums">0.0 hrs</CardTitle>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function StaffDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Instructor & Office Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Member 2 — Today&apos;s assigned lessons, pickup addresses, shift leave toggle, and pending enquiries.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Today&apos;s Lessons</CardDescription>
            <CardTitle>0 Scheduled</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Pending Enquiries</CardDescription>
            <CardTitle>0 Follow-ups</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Hours Taught (Month)</CardDescription>
            <CardTitle>0.0 hrs</CardTitle>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}

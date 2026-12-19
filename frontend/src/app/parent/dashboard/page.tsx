import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function ParentDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Parent Overview</h1>
        <p className="text-sm text-muted-foreground">
          Member 4 — Monitor your child&apos;s lesson progress, attendance, RTO readiness, and fee balance at a glance.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Lessons Completed</CardDescription>
            <CardTitle>0 / 20</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Attendance Rate</CardDescription>
            <CardTitle>100%</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Fee Balance Due</CardDescription>
            <CardTitle>₹0.00</CardTitle>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}

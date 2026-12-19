import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function LearnerDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Driving Journey</h1>
        <p className="text-sm text-muted-foreground">
          Member 3 — Automatic lesson quota countdown, next lesson reminder, licence countdown, and balance due.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader>
            <CardDescription>Course Progress</CardDescription>
            <CardTitle>0 / 20 Lessons</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>RTO Licence Stage</CardDescription>
            <CardTitle>Pending Docs</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Balance Due</CardDescription>
            <CardTitle>₹0.00</CardTitle>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}

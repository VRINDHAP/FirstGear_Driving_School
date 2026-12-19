import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function StaffDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Office Staff & Tutor Desk Dashboard
        </h1>
        <p className="text-sm text-slate-500">
          Vrindha — Pending enquiries, KYC verifications, RTO licence alerts, and walk-in fee collection.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>Pending Enquiries</CardDescription>
            <CardTitle className="tabular-nums">0 Follow-ups</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Pending KYC</CardDescription>
            <CardTitle className="tabular-nums">0 Learners</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Expiring Licences</CardDescription>
            <CardTitle className="tabular-nums">0 Alerts</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Open Fee Dues</CardDescription>
            <CardTitle className="tabular-nums">0 Invoices</CardTitle>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}

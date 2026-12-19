import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminDashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Owner & Operations Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Nandhana — Live revenue, outstanding dues, active breakdowns, and RTO expiry alerts.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>Revenue (This Month)</CardDescription>
            <CardTitle>₹0.00</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Connect via <code>useAdminDashboard()</code>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Outstanding Dues</CardDescription>
            <CardTitle>₹0.00</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Active Fleet</CardDescription>
            <CardTitle>12 Cars • 6 Scooters</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Expiring Licences (&lt;30d)</CardDescription>
            <CardTitle>0 Alerts</CardTitle>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}

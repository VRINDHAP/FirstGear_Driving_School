import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>New Learner / Trial Registration</CardTitle>
          <CardDescription>
            Book a trial lesson or enroll directly in Two-Wheeler, Car Learner, Car + Licence, or Refresher.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Connect this form to <code>POST /api/v1/auth/register</code>.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

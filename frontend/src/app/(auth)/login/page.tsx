import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>FirstGear Portal Login</CardTitle>
          <CardDescription>
            Sign in with your Admin, Staff/Tutor, Learner, or Parent credentials.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Connect this form to <code>POST /api/v1/auth/login</code> using{" "}
            <code>apiRequest</code> and redirect via <code>getPortalHomeByRole(user.role)</code>.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; dev_reset_url?: string } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string; dev_reset_url?: string }>(
        "/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({ email: email.trim().toLowerCase() }),
        }
      );
      setResult(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request reset link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 p-4">
      <Card className="w-full max-w-md rounded-2xl border-zinc-200 bg-white shadow-sm">
        <CardHeader className="space-y-1.5 pb-4">
          <Link href="/login" className="text-xs font-medium text-zinc-500 hover:text-zinc-950">
            ← Back to Sign in
          </Link>
          <CardTitle className="text-2xl font-bold tracking-tight text-zinc-950">
            Reset password
          </CardTitle>
          <CardDescription className="text-sm text-zinc-500">
            Enter your registered email address to receive a single-use 30-minute reset link.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="fp-email" className="text-xs font-semibold text-zinc-700">
                Email Address
              </label>
              <input
                id="fp-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
              />
            </div>

            {error && (
              <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {result && (
              <div role="status" className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{result.message}</span>
                </div>
                {result.dev_reset_url && (
                  <a
                    href={result.dev_reset_url}
                    className="block truncate rounded-lg border border-emerald-300 bg-white px-2.5 py-2 font-mono text-[11px] font-semibold text-emerald-900 underline"
                  >
                    Open Reset Link (Dev Mode) →
                  </a>
                )}
              </div>
            )}

            <Button type="submit" disabled={busy} className="fg-press h-11 w-full rounded-lg bg-zinc-950 text-sm font-medium text-white hover:bg-zinc-800">
              {busy ? "Generating link..." : "Send Reset Link"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

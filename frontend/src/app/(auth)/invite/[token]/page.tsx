"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api-client";
import { getPortalHomeByRole, saveAuthSession } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { GenderType, UserRole } from "@/types/shared";

interface InviteMetadata {
  role: "INSTRUCTOR" | "STAFF";
  email_locked: boolean;
  prefilled_email: string;
  prefilled_name: string;
  shift: "MORNING" | "EVENING" | "FULL_DAY";
  can_teach_car: boolean;
  can_teach_scooter: boolean;
  hourly_rate: number;
  expires_at: string | null;
}

interface AcceptInviteResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: {
    id: string;
    email: string;
    phone: string;
    full_name: string;
    role: UserRole;
    gender: GenderType;
    is_active: boolean;
  };
}

const SHIFT_LABELS: Record<string, string> = {
  MORNING: "Morning (6 AM – 1 PM)",
  EVENING: "Evening (1 PM – 8 PM)",
  FULL_DAY: "Full Day (6 AM – 8 PM)",
};

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = String(params?.token || "");

  const [invite, setInvite] = useState<InviteMetadata | null>(null);
  const [loading, setLoading] = useState(true);
  const [fatalError, setFatalError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<GenderType>("OTHER");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setFatalError(null);
      try {
        const res = await apiRequest<InviteMetadata>(
          `/auth/invites/${encodeURIComponent(token)}`
        );
        if (!active) return;
        setInvite(res.data);
        setFullName(res.data.prefilled_name || "");
        setEmail(res.data.prefilled_email || "");
      } catch (err) {
        if (!active) return;
        setFatalError(
          err instanceof Error
            ? err.message
            : "This invite link is invalid, expired, or has already been used."
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    if (token) void load();
    return () => {
      active = false;
    };
  }, [token]);

  const passwordsEntered = password.length > 0 && confirmPassword.length > 0;
  const passwordsMatch = passwordsEntered && password === confirmPassword;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError("Enter your full name.");
      return;
    }
    if (phone.trim().length < 10) {
      setFormError("Enter a valid 10-digit phone number.");
      return;
    }
    if (password.length < 6) {
      setFormError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setFormError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest<AcceptInviteResponse>(
        `/auth/invites/${encodeURIComponent(token)}/accept`,
        {
          method: "POST",
          body: JSON.stringify({
            full_name: fullName.trim(),
            email: email.trim(),
            phone: phone.trim(),
            gender,
            password,
            confirm_password: confirmPassword,
          }),
        }
      );

      saveAuthSession(res.data.access_token, res.data.user.role, res.data.refresh_token);
      router.replace(getPortalHomeByRole(res.data.user.role));
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to complete account setup."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 p-4 py-10">
      <Card className="w-full max-w-md rounded-2xl border-zinc-200 bg-white shadow-sm">
        <CardHeader className="space-y-1.5 pb-4">
          <Link
            href="/"
            prefetch={true}
            className="text-xs font-medium text-zinc-500 hover:text-zinc-950"
          >
            ← FirstGear Driving School
          </Link>
          <CardTitle className="flex items-center gap-2 text-2xl font-bold tracking-tight text-zinc-950">
            <ShieldCheck className="h-5 w-5 text-zinc-950" />
            Set up your account
          </CardTitle>
          <CardDescription className="text-sm text-zinc-500">
            This one-time invite link activates your FirstGear team account and stops working once submitted.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {loading && (
            <div className="space-y-3 py-6">
              <div className="h-12 animate-pulse rounded-lg bg-zinc-100" />
              <div className="h-11 animate-pulse rounded-lg bg-zinc-100" />
              <div className="h-11 animate-pulse rounded-lg bg-zinc-100" />
            </div>
          )}

          {!loading && fatalError && (
            <div className="space-y-4">
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div>
                  <p className="font-semibold">Invite link unavailable</p>
                  <p className="mt-0.5 text-red-700">{fatalError}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <Link
                  href="/login"
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-lg bg-zinc-950 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  Go to Sign in
                </Link>
                <Link
                  href="/"
                  className="inline-flex h-10 flex-1 items-center justify-center rounded-lg border border-zinc-300 bg-white text-sm font-semibold text-zinc-800 hover:bg-zinc-50"
                >
                  Home
                </Link>
              </div>
            </div>
          )}

          {!loading && invite && (
            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Assigned Role & Work Details */}
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-zinc-600">Assigned Role</span>
                  <Badge className="border-zinc-950 bg-zinc-950 text-[10px] font-semibold text-white">
                    {invite.role === "INSTRUCTOR" ? "Instructor" : "Staff (Office)"}
                  </Badge>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-zinc-600">
                  <span>Shift: <strong className="text-zinc-950">{SHIFT_LABELS[invite.shift] || invite.shift}</strong></span>
                  {invite.role === "INSTRUCTOR" && (
                    <span>
                      Teaches:{" "}
                      <strong className="text-zinc-950">
                        {[invite.can_teach_car && "Car", invite.can_teach_scooter && "Scooter"]
                          .filter(Boolean)
                          .join(" & ")}
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="inv-name" className="text-xs font-semibold text-zinc-700">
                  Full Name
                </label>
                <input
                  id="inv-name"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="inv-email" className="text-xs font-semibold text-zinc-700">
                    Email {invite.email_locked && <span className="text-zinc-400">(locked)</span>}
                  </label>
                  <input
                    id="inv-email"
                    type="email"
                    required
                    readOnly={invite.email_locked}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@firstgear.in"
                    className={cn(
                      "h-11 w-full rounded-lg border px-3 text-sm focus:outline-none",
                      invite.email_locked
                        ? "border-zinc-200 bg-zinc-100 text-zinc-600"
                        : "border-zinc-300 bg-white text-zinc-950 focus:border-zinc-950 focus:ring-1 focus:ring-zinc-950"
                    )}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="inv-phone" className="text-xs font-semibold text-zinc-700">
                    Phone Number
                  </label>
                  <input
                    id="inv-phone"
                    type="tel"
                    required
                    minLength={10}
                    maxLength={20}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="inv-gender" className="text-xs font-semibold text-zinc-700">
                  Gender
                </label>
                <select
                  id="inv-gender"
                  value={gender}
                  onChange={(e) => setGender(e.target.value as GenderType)}
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                >
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                  <option value="OTHER">Prefer not to say</option>
                </select>
                {invite.role === "INSTRUCTOR" && (
                  <p className="text-[11px] text-zinc-500">
                    Helps learners who specifically request a woman instructor find you.
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="inv-password" className="text-xs font-semibold text-zinc-700">
                  Create Password
                </label>
                <div className="relative">
                  <input
                    id="inv-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setFormError(null);
                    }}
                    placeholder="Minimum 6 characters"
                    className="h-11 w-full rounded-lg border border-zinc-300 bg-white pl-3 pr-10 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide passwords" : "Show passwords"}
                    className="absolute right-2.5 top-3 text-zinc-400 hover:text-zinc-900"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="inv-confirm" className="text-xs font-semibold text-zinc-700">
                  Confirm Password
                </label>
                <input
                  id="inv-confirm"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setFormError(null);
                  }}
                  placeholder="Re-enter your password"
                  className={cn(
                    "h-11 w-full rounded-lg border bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:outline-none focus:ring-1",
                    passwordsEntered && !passwordsMatch
                      ? "border-red-400 focus:border-red-500 focus:ring-red-500"
                      : "border-zinc-300 focus:border-zinc-950 focus:ring-zinc-950"
                  )}
                />
                {passwordsEntered && (
                  <p
                    className={cn(
                      "flex items-center gap-1.5 text-xs font-medium",
                      passwordsMatch ? "text-emerald-700" : "text-red-600"
                    )}
                  >
                    {passwordsMatch ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Passwords match
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-3.5 w-3.5" />
                        Passwords do not match
                      </>
                    )}
                  </p>
                )}
              </div>

              {formError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <Button
                type="submit"
                disabled={submitting || (passwordsEntered && !passwordsMatch)}
                className="fg-press h-11 w-full rounded-lg bg-zinc-950 text-sm font-medium text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-600"
              >
                {submitting ? "Activating account..." : "Activate Account & Sign In"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

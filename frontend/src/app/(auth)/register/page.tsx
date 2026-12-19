"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useRegister } from "@/features/auth/hooks/use-auth";
import type { PublicSignupRole } from "@/features/auth/types";
import { getPortalHomeByRole } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { GenderType } from "@/types/shared";

export default function RegisterPage() {
  const router = useRouter();
  const registerMutation = useRegister();

  const [role, setRole] = useState<PublicSignupRole>("LEARNER");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [childPhone, setChildPhone] = useState("");
  const [gender, setGender] = useState<GenderType>("OTHER");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const passwordsEntered = password.length > 0 && confirmPassword.length > 0;
  const passwordsMatch = passwordsEntered && password === confirmPassword;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (password.length < 6) {
      setLocalError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setLocalError("Passwords do not match.");
      return;
    }
    if (role === "PARENT" && childPhone.trim().length < 10) {
      setLocalError("Enter your child's registered phone number.");
      return;
    }

    registerMutation.mutate(
      {
        full_name: fullName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        confirm_password: confirmPassword,
        gender,
        role,
        child_phone: role === "PARENT" ? childPhone.trim() : null,
      },
      {
        onSuccess: (data) => {
          router.push(getPortalHomeByRole(data.user.role));
        },
      }
    );
  };

  const errorMessage =
    localError ?? (registerMutation.isError ? registerMutation.error.message : null);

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
          <CardTitle className="text-2xl font-bold tracking-tight text-zinc-950">
            Create account
          </CardTitle>
          <CardDescription className="text-sm text-zinc-500">
            Sign up as a learner or parent. Staff and instructor accounts are issued by the school.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Public Role Segmented Switcher (Learner & Parent ONLY) */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 p-1">
              {(
                [
                  { value: "LEARNER", label: "Learner" },
                  { value: "PARENT", label: "Parent" },
                ] as const
              ).map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setRole(option.value);
                    setLocalError(null);
                  }}
                  aria-pressed={role === option.value}
                  className={cn(
                    "fg-press rounded-lg py-2 text-sm font-semibold transition-colors",
                    role === option.value
                      ? "bg-zinc-950 text-white shadow-sm"
                      : "text-zinc-600 hover:text-zinc-950"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-name" className="text-xs font-semibold text-zinc-700">
                Full Name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Aarav Deshmukh"
                className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="reg-email" className="text-xs font-semibold text-zinc-700">
                  Email
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="reg-phone" className="text-xs font-semibold text-zinc-700">
                  Phone Number
                </label>
                <input
                  id="reg-phone"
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

            {role === "PARENT" && (
              <div className="space-y-1.5 rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                <label htmlFor="reg-child-phone" className="text-xs font-semibold text-zinc-900">
                  Child&apos;s Registered Phone Number
                </label>
                <input
                  id="reg-child-phone"
                  type="tel"
                  required
                  minLength={10}
                  maxLength={20}
                  value={childPhone}
                  onChange={(e) => setChildPhone(e.target.value)}
                  placeholder="Learner's 10-digit phone"
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
                />
                <p className="text-[11px] text-zinc-500">
                  Your child must register as a Learner first so we can link both accounts.
                </p>
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="reg-gender" className="text-xs font-semibold text-zinc-700">
                Gender
              </label>
              <select
                id="reg-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as GenderType)}
                className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
              >
                <option value="OTHER">Prefer not to say</option>
                <option value="FEMALE">Female</option>
                <option value="MALE">Male</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="text-xs font-semibold text-zinc-700">
                Password
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setLocalError(null);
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
              <label htmlFor="reg-confirm-password" className="text-xs font-semibold text-zinc-700">
                Confirm Password
              </label>
              <input
                id="reg-confirm-password"
                type={showPassword ? "text" : "password"}
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setLocalError(null);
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

            {errorMessage && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{errorMessage}</span>
              </div>
            )}

            <Button
              type="submit"
              disabled={registerMutation.isPending || (passwordsEntered && !passwordsMatch)}
              className="fg-press h-11 w-full rounded-lg bg-zinc-950 text-sm font-medium text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-600"
            >
              {registerMutation.isPending ? "Creating account..." : "Create account"}
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-zinc-600">
            Already have an account?{" "}
            <Link
              href="/login"
              prefetch={true}
              className="font-semibold text-zinc-950 underline-offset-2 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}

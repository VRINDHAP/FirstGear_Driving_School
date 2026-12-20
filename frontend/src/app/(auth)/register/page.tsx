"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { Button } from "@/components/ui/button";
import { useRegister } from "@/features/auth/hooks/use-auth";
import { getPortalHomeByRole } from "@/lib/auth";
import { cn } from "@/lib/utils";
import type { GenderType } from "@/types/shared";

const GENDER_OPTIONS: { value: GenderType; label: string }[] = [
  { value: "FEMALE", label: "Female" },
  { value: "MALE", label: "Male" },
  { value: "OTHER", label: "Other" },
];

export default function RegisterPage() {
  const router = useRouter();
  const registerMutation = useRegister();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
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

    registerMutation.mutate(
      {
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        password,
        confirm_password: confirmPassword,
        gender,
        role: "LEARNER",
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

  const inputClass =
    "h-10 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 text-sm text-zinc-950 placeholder:text-zinc-400 transition-colors focus:border-zinc-950 focus:bg-white focus:outline-none";

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-8">
      <div className="w-full max-w-[420px] rounded-2xl border border-zinc-200 bg-white p-7 shadow-sm sm:p-8">
        <div className="mb-6 space-y-4">
          <Link
            href="/"
            prefetch={true}
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-zinc-500 transition-colors hover:text-zinc-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
          <BrandLogo href="/" subtitle="Driving School · Pune" compact />
          <div>
            <h1 className="text-xl font-bold tracking-[-0.025em] text-zinc-950">
              Create account
            </h1>
            <p className="mt-1 text-[13px] text-zinc-500">
              Learner signup — takes less than a minute.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="reg-name" className="text-xs font-medium text-zinc-600">
              Full name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              minLength={2}
              autoComplete="name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Deshmukh"
              className={inputClass}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="reg-email" className="text-xs font-medium text-zinc-600">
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
                className={inputClass}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-phone" className="text-xs font-medium text-zinc-600">
                Phone
              </label>
              <input
                id="reg-phone"
                type="tel"
                required
                minLength={10}
                maxLength={20}
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className={inputClass}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-zinc-600">Gender</span>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-zinc-100 p-1">
              {GENDER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setGender(opt.value)}
                  aria-pressed={gender === opt.value}
                  className={cn(
                    "fg-press h-8 rounded-md text-xs font-medium transition-all",
                    gender === opt.value
                      ? "bg-white text-zinc-950 shadow-sm"
                      : "text-zinc-500 hover:text-zinc-900"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="reg-password" className="text-xs font-medium text-zinc-600">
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
                  placeholder="Min 6 chars"
                  className={cn(inputClass, "pr-9")}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide passwords" : "Show passwords"}
                  className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-900"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="reg-confirm-password" className="text-xs font-medium text-zinc-600">
                Confirm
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
                placeholder="Re-enter"
                className={cn(
                  inputClass,
                  passwordsEntered && !passwordsMatch && "border-red-400 focus:border-red-500"
                )}
              />
            </div>
          </div>

          {passwordsEntered && (
            <p
              className={cn(
                "-mt-1 flex items-center gap-1.5 text-xs font-medium",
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

          {errorMessage && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <Button
            type="submit"
            disabled={registerMutation.isPending || (passwordsEntered && !passwordsMatch)}
            className="fg-press h-10 w-full rounded-lg bg-zinc-950 text-sm font-medium text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-500"
          >
            {registerMutation.isPending ? "Creating account..." : "Create account"}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-zinc-500">
          Already have an account?{" "}
          <Link
            href="/login"
            prefetch={true}
            className="font-semibold text-zinc-950 underline-offset-2 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}

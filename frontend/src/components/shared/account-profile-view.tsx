"use client";

import { type FormEvent, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, CheckCircle2, Lock, Mail, Phone, Shield, User } from "lucide-react";
import { authApi } from "@/features/auth/api";
import { cn } from "@/lib/utils";
import type { GenderType } from "@/types/shared";

interface AccountProfileViewProps {
  title?: string;
  subtitle?: string;
}

const GENDER_OPTIONS: { value: GenderType; label: string }[] = [
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
  { value: "OTHER", label: "Other" },
];

function formatShift(shift: string) {
  if (shift === "MORNING") return "Morning (6 AM – 1 PM IST)";
  if (shift === "EVENING") return "Evening (1 PM – 8 PM IST)";
  return "Full Day (6 AM – 8 PM IST)";
}

function formatRoleLabel(role: string, staffKind?: string) {
  if (role === "ADMIN") return "Owner / Admin";
  if (role === "INSTRUCTOR") return "Driving Instructor";
  if (role === "STAFF") return staffKind === "OFFICE" ? "Office Staff" : "Staff";
  if (role === "LEARNER") return "Learner";
  return role;
}

function initialsOf(name: string) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "FG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AccountProfileView({
  title = "Profile",
  subtitle = "Manage your account details and password.",
}: AccountProfileViewProps) {
  const queryClient = useQueryClient();

  const profileQuery = useQuery({
    queryKey: ["auth", "profile"],
    queryFn: async () => (await authApi.getProfile()).data,
    staleTime: 30_000,
  });

  const profile = profileQuery.data ?? null;

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState<GenderType>("OTHER");
  const [profileNotice, setProfileNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwNotice, setPwNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name || "");
    setPhone(profile.phone || "");
    setGender((profile.gender as GenderType) || "OTHER");
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: () =>
      authApi.updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim(),
        gender,
      }),
    onSuccess: (res) => {
      queryClient.setQueryData(["auth", "profile"], res.data);
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      setProfileNotice({ kind: "success", text: "Profile updated." });
    },
    onError: (err) => {
      setProfileNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not update profile.",
      });
    },
  });

  const passwordMutation = useMutation({
    mutationFn: () =>
      authApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      }),
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPwNotice({ kind: "success", text: "Password updated successfully." });
    },
    onError: (err) => {
      setPwNotice({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not update password.",
      });
    },
  });

  const handleProfileSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setProfileNotice(null);
    if (fullName.trim().length < 2) {
      setProfileNotice({ kind: "error", text: "Full name must be at least 2 characters." });
      return;
    }
    if (phone.trim().length < 10) {
      setProfileNotice({ kind: "error", text: "Enter a valid phone number." });
      return;
    }
    updateMutation.mutate();
  };

  const handlePasswordSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setPwNotice(null);
    if (!currentPassword) {
      setPwNotice({ kind: "error", text: "Enter your current password." });
      return;
    }
    if (newPassword.length < 6) {
      setPwNotice({ kind: "error", text: "New password must be at least 6 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwNotice({ kind: "error", text: "New passwords do not match." });
      return;
    }
    passwordMutation.mutate();
  };

  if (profileQuery.isLoading) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">{title}</h1>
          <p className="text-sm text-zinc-500">{subtitle}</p>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-48 animate-pulse rounded-2xl bg-zinc-200" />
          <div className="h-48 animate-pulse rounded-2xl bg-zinc-200" />
        </div>
      </div>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">{title}</h1>
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {profileQuery.error instanceof Error
              ? profileQuery.error.message
              : "Could not load your profile."}
          </span>
          <button
            type="button"
            onClick={() => void profileQuery.refetch()}
            className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const team = profile.team_profile;
  const memberSince = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "—";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-950">{title}</h1>
        <p className="text-sm text-zinc-500">{subtitle}</p>
      </div>

      {/* Top Monochrome Black Summary Cards */}
      <div className={cn("grid gap-4", team ? "lg:grid-cols-2" : "grid-cols-1")}>
        <div className="rounded-2xl border border-zinc-900 bg-zinc-950 p-6 text-white shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-sm font-bold text-zinc-950">
                {initialsOf(profile.full_name)}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold tracking-tight text-white">
                  {profile.full_name}
                </h2>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {formatRoleLabel(profile.role, team?.staff_kind)}
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              {profile.is_active ? "Active" : "Inactive"}
            </span>
          </div>

          <div className="mt-6 grid gap-3 border-t border-zinc-800 pt-4 text-xs sm:grid-cols-2">
            <div className="flex items-center gap-2 text-zinc-300">
              <Mail className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <span className="truncate">{profile.email}</span>
            </div>
            <div className="flex items-center gap-2 text-zinc-300">
              <Phone className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <span className="tabular-nums">{profile.phone || "—"}</span>
            </div>
            <div className="flex items-center gap-2 text-zinc-300">
              <User className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <span>{profile.gender}</span>
            </div>
            <div className="flex items-center gap-2 text-zinc-300">
              <Shield className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
              <span>Joined {memberSince}</span>
            </div>
          </div>
        </div>

        {team && (
          <div className="rounded-2xl border border-zinc-900 bg-zinc-950 p-6 text-white shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                  Assignment
                </p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">
                  {team.staff_kind === "INSTRUCTOR" ? "Teaching Details" : "Office Desk Details"}
                </h2>
              </div>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                  team.is_on_leave
                    ? "border border-amber-400/40 bg-amber-500/20 text-amber-200"
                    : "border border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                )}
              >
                {team.is_on_leave ? "On Leave" : "Available"}
              </span>
            </div>

            <div className="mt-6 grid gap-4 border-t border-zinc-800 pt-4 text-xs sm:grid-cols-2">
              <div>
                <p className="text-zinc-500">Shift</p>
                <p className="mt-1 font-medium text-white">{formatShift(team.shift)}</p>
              </div>
              {team.staff_kind === "INSTRUCTOR" ? (
                <div>
                  <p className="text-zinc-500">Vehicles Assigned</p>
                  <p className="mt-1 font-medium text-white">
                    {[team.can_teach_car && "Car", team.can_teach_scooter && "Scooter"]
                      .filter(Boolean)
                      .join(" & ") || "None"}
                  </p>
                </div>
              ) : (
                <div>
                  <p className="text-zinc-500">Department</p>
                  <p className="mt-1 font-medium text-white">Admissions & Operations</p>
                </div>
              )}
              {team.staff_kind === "INSTRUCTOR" && (
                <div>
                  <p className="text-zinc-500">Hourly Rate</p>
                  <p className="mt-1 font-medium tabular-nums text-white">
                    ₹{team.hourly_rate.toLocaleString("en-IN")}/hr
                  </p>
                </div>
              )}
              {team.is_on_leave && team.leave_note && (
                <div>
                  <p className="text-zinc-500">Leave Note</p>
                  <p className="mt-1 font-medium text-amber-300">{team.leave_note}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Edit Profile & Change Password Forms */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account Details Form */}
        <form
          onSubmit={handleProfileSubmit}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
        >
          <div>
            <h3 className="text-base font-semibold text-zinc-950">Account Details</h3>
            <p className="text-xs text-zinc-500">
              Email is locked as your unique login ID.
            </p>
          </div>

          {profileNotice && (
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium",
                profileNotice.kind === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-red-200 bg-red-50 text-red-700"
              )}
            >
              {profileNotice.kind === "success" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{profileNotice.text}</span>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="prof-email" className="block text-xs font-medium text-zinc-700">
              Email (locked)
            </label>
            <div className="relative">
              <input
                id="prof-email"
                type="email"
                value={profile.email}
                disabled
                className="h-10 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 pr-9 text-sm text-zinc-500"
              />
              <Lock className="absolute right-3 top-3 h-4 w-4 text-zinc-400" />
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="prof-name" className="block text-xs font-medium text-zinc-700">
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="prof-phone" className="block text-xs font-medium text-zinc-700">
              Phone Number
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-zinc-700">Gender</span>
            <div className="grid grid-cols-3 gap-2">
              {GENDER_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setGender(opt.value)}
                  className={cn(
                    "fg-press h-9 rounded-lg border text-xs font-semibold transition-colors",
                    gender === opt.value
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="fg-press inline-flex h-10 w-full items-center justify-center rounded-lg bg-zinc-950 px-4 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            {updateMutation.isPending ? "Saving..." : "Save Profile"}
          </button>
        </form>

        {/* Change Password Form */}
        <form
          onSubmit={handlePasswordSubmit}
          className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
        >
          <div>
            <h3 className="text-base font-semibold text-zinc-950">Change Password</h3>
            <p className="text-xs text-zinc-500">
              Use at least 6 characters for your new password.
            </p>
          </div>

          {pwNotice && (
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium",
                pwNotice.kind === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-red-200 bg-red-50 text-red-700"
              )}
            >
              {pwNotice.kind === "success" ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{pwNotice.text}</span>
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="pw-current" className="block text-xs font-medium text-zinc-700">
              Current Password
            </label>
            <input
              id="pw-current"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="pw-new" className="block text-xs font-medium text-zinc-700">
              New Password
            </label>
            <input
              id="pw-new"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="pw-confirm" className="block text-xs font-medium text-zinc-700">
              Confirm New Password
            </label>
            <input
              id="pw-confirm"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={passwordMutation.isPending}
            className="fg-press inline-flex h-10 w-full items-center justify-center rounded-lg border border-zinc-950 bg-white px-4 text-sm font-semibold text-zinc-950 hover:bg-zinc-950 hover:text-white disabled:opacity-60"
          >
            {passwordMutation.isPending ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>
    </div>
  );
}

"use client";

import { type FormEvent, useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Link2,
  RefreshCw,
  Trash2,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminApi } from "@/features/admin/api";
import type {
  CreateTeamInvitePayload,
  PendingTeamInvite,
} from "@/features/admin/types";

const INITIAL_FORM: CreateTeamInvitePayload = {
  role: "INSTRUCTOR",
  email: "",
  full_name: "",
  shift: "MORNING",
  can_teach_car: true,
  can_teach_scooter: false,
  hourly_rate: 300,
  expires_in_hours: 24,
};

function formatDateTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Admin card for issuing single-use onboarding links for Instructors and Staff.
 * The invitee opens the link and sets their own profile details, gender, and password.
 */
export function AddTeamMemberCard() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CreateTeamInvitePayload>(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [generatedLink, setGeneratedLink] = useState<{
    url: string;
    role: string;
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const [pendingInvites, setPendingInvites] = useState<PendingTeamInvite[]>([]);
  const [loadingPending, setLoadingPending] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const loadPending = useCallback(async () => {
    setLoadingPending(true);
    try {
      const res = await adminApi.listTeamInvites();
      setPendingInvites(res.data.invites || []);
    } catch {
      // Keep card usable even if pending list fails to load.
    } finally {
      setLoadingPending(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadPending();
    }
  }, [open, loadPending]);

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setGeneratedLink(null);
    setCopied(false);

    if (!form.email.trim() || !form.email.includes("@")) {
      setErrorMsg("Enter a valid email address to lock this invite link.");
      return;
    }
    if (form.role === "INSTRUCTOR" && !form.can_teach_car && !form.can_teach_scooter) {
      setErrorMsg("Select at least one vehicle type (Car or Scooter) for an instructor.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await adminApi.createTeamInvite({
        ...form,
        email: form.email.trim().toLowerCase(),
        full_name: form.full_name?.trim() || undefined,
      });
      setGeneratedLink({
        url: res.data.invite_url,
        role: res.data.invite.role,
        expiresAt: res.data.expires_at,
      });
      setForm(INITIAL_FORM);
      await loadPending();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate invite link.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleRegenerate = async (userId: string) => {
    setErrorMsg(null);
    setCopied(false);
    setActionBusyId(userId);
    try {
      const res = await adminApi.regenerateTeamInvite(
        userId,
        ([4, 12, 24].includes(form.expires_in_hours) ? form.expires_in_hours : 24) as 4 | 12 | 24
      );
      setGeneratedLink({
        url: res.data.invite_url,
        role: res.data.role,
        expiresAt: res.data.expires_at,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to regenerate link.");
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRevoke = async (userId: string) => {
    setErrorMsg(null);
    setActionBusyId(userId);
    try {
      await adminApi.revokeTeamInvite(userId);
      setPendingInvites((prev) => prev.filter((item) => item.user_id !== userId));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to revoke invite.");
    } finally {
      setActionBusyId(null);
    }
  };

  return (
    <Card className="border-zinc-300/90 bg-white shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-5">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-zinc-950">
            <UserPlus className="h-4 w-4 text-zinc-950" />
            Invite Team Members (One-Time Link)
          </CardTitle>
          <CardDescription className="text-xs text-zinc-500">
            Generate a single-use setup link for Instructors or Staff so they enter their own details and password.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant={open ? "outline" : "default"}
          size="sm"
          onClick={() => {
            setOpen((v) => !v);
            setErrorMsg(null);
          }}
          className={!open ? "bg-zinc-950 text-white hover:bg-zinc-800" : ""}
        >
          {open ? "Close" : "Generate Invite Link"}
        </Button>
      </CardHeader>

      {open && (
        <CardContent className="space-y-5 border-t border-zinc-200 p-5">
          <form onSubmit={handleGenerate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-700">Role</label>
              <select
                value={form.role}
                onChange={(e) => {
                  const nextRole = e.target.value as "INSTRUCTOR" | "STAFF";
                  setForm({
                    ...form,
                    role: nextRole,
                    can_teach_car: nextRole === "INSTRUCTOR",
                    can_teach_scooter: false,
                  });
                }}
                className="mt-1 h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
              >
                <option value="INSTRUCTOR">Instructor</option>
                <option value="STAFF">Staff (Office Desk)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">Shift</label>
              <select
                value={form.shift}
                onChange={(e) =>
                  setForm({
                    ...form,
                    shift: e.target.value as "MORNING" | "EVENING" | "FULL_DAY",
                  })
                }
                className="mt-1 h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
              >
                <option value="MORNING">Morning (6 AM – 1 PM)</option>
                <option value="EVENING">Evening (1 PM – 8 PM)</option>
                <option value="FULL_DAY">Full Day (6 AM – 8 PM)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">Link Expiry</label>
              <select
                value={form.expires_in_hours}
                onChange={(e) =>
                  setForm({ ...form, expires_in_hours: Number(e.target.value) })
                }
                className="mt-1 h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none"
              >
                <option value={4}>4 hours</option>
                <option value={12}>12 hours</option>
                <option value={24}>24 hours</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Hourly Rate (₹)
              </label>
              <input
                type="number"
                min={0}
                value={form.hourly_rate}
                onChange={(e) =>
                  setForm({ ...form, hourly_rate: Number(e.target.value) || 0 })
                }
                className="mt-1 h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm tabular-nums text-zinc-950 focus:border-zinc-950 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Lock Email <span className="text-red-600">*</span>
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="priya@firstgear.in"
                className="mt-1 h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Pre-fill Name <span className="font-normal text-zinc-400">(optional)</span>
              </label>
              <input
                type="text"
                value={form.full_name || ""}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="e.g. Priya Deshmukh"
                className="mt-1 h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
              />
            </div>

            {form.role === "INSTRUCTOR" && (
              <div className="flex flex-wrap items-center gap-5 text-sm text-zinc-700 sm:col-span-2 lg:col-span-3">
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={form.can_teach_car}
                    onChange={(e) =>
                      setForm({ ...form, can_teach_car: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-zinc-300 accent-zinc-950"
                  />
                  Can teach Car
                </label>
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={form.can_teach_scooter}
                    onChange={(e) =>
                      setForm({ ...form, can_teach_scooter: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-zinc-300 accent-zinc-950"
                  />
                  Can teach Scooter
                </label>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
              <Button
                type="submit"
                disabled={submitting}
                className="gap-2 bg-zinc-950 text-white hover:bg-zinc-800"
              >
                <Link2 className="h-4 w-4" />
                {submitting ? "Generating..." : "Create One-Time Link"}
              </Button>
              {errorMsg && (
                <p className="flex items-center gap-1.5 text-xs font-medium text-red-700">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {errorMsg}
                </p>
              )}
            </div>
          </form>

          {/* Newly Generated Single-Use Link Box */}
          {generatedLink && (
            <div className="space-y-2 rounded-xl border border-emerald-300 bg-emerald-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                  One-time {generatedLink.role} invite link ready
                </p>
                <span className="text-xs text-emerald-800">
                  Expires {formatDateTime(generatedLink.expiresAt)}
                </span>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  readOnly
                  value={generatedLink.url}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label="Generated one-time invite link"
                  className="h-10 flex-1 rounded-lg border border-emerald-300 bg-white px-3 font-mono text-xs text-zinc-900 focus:outline-none"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleCopy(generatedLink.url)}
                  className="h-10 shrink-0 gap-1.5 bg-zinc-950 text-white hover:bg-zinc-800"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Link
                    </>
                  )}
                </Button>
              </div>
              <p className="text-[11px] text-emerald-800">
                Share this link directly via WhatsApp or email. It stops working immediately once the member sets up their account.
              </p>
            </div>
          )}

          {/* Pending Unaccepted Invites */}
          <div className="space-y-2.5 border-t border-zinc-200 pt-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wide text-zinc-600">
                Pending Invites ({pendingInvites.length})
              </h4>
              <button
                type="button"
                onClick={() => void loadPending()}
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-950"
              >
                <RefreshCw className={`h-3 w-3 ${loadingPending ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>

            {pendingInvites.length === 0 ? (
              <p className="rounded-lg border border-dashed border-zinc-200 bg-zinc-50 px-3 py-3 text-xs text-zinc-500">
                No unused invite links waiting right now.
              </p>
            ) : (
              <div className="divide-y divide-zinc-200 rounded-xl border border-zinc-200 bg-white">
                {pendingInvites.map((item) => (
                  <div
                    key={item.user_id}
                    className="flex flex-col gap-2 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="border-zinc-300 bg-zinc-100 text-[10px] font-semibold text-zinc-900">
                          {item.role}
                        </Badge>
                        <span className="font-semibold text-zinc-950">
                          {item.full_name || item.email || "Unassigned invite"}
                        </span>
                        <span className="text-zinc-400">· {item.shift}</span>
                        {item.role === "INSTRUCTOR" && (
                          <span className="text-zinc-500">
                            · {[item.can_teach_car && "Car", item.can_teach_scooter && "Scooter"].filter(Boolean).join(" & ")}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-zinc-500">
                        {item.email ? `Locked to ${item.email} · ` : "Open email · "}
                        Created {formatDateTime(item.created_at)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={actionBusyId === item.user_id}
                        onClick={() => void handleRegenerate(item.user_id)}
                        className="h-8 gap-1 text-xs"
                      >
                        <RefreshCw className="h-3 w-3" />
                        New Link
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={actionBusyId === item.user_id}
                        onClick={() => void handleRevoke(item.user_id)}
                        className="h-8 gap-1 border-red-200 text-xs text-red-700 hover:bg-red-50"
                      >
                        <Trash2 className="h-3 w-3" />
                        Revoke
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      )}
    </Card>
  );
}

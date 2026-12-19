"use client";

import { type FormEvent, useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { adminApi } from "@/features/admin/api";
import type { CreateTeamMemberPayload } from "@/features/admin/types";

const INITIAL_FORM: CreateTeamMemberPayload = {
  full_name: "",
  email: "",
  phone: "",
  password: "",
  role: "INSTRUCTOR",
  gender: "OTHER",
  shift: "MORNING",
  can_teach_car: true,
  can_teach_scooter: false,
  hourly_rate: 300,
};

export function AddTeamMemberCard() {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<CreateTeamMemberPayload>(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const res = await adminApi.createTeamMember(form);
      setSuccessMsg(
        `Created ${res.data.user.role} account for ${res.data.user.full_name} (${res.data.user.email}).`
      );
      setForm(INITIAL_FORM);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create account.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="border-slate-200 bg-white shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 p-5">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <UserPlus className="h-4 w-4 text-blue-600" />
            Team Accounts (Instructor &amp; Staff)
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            Only admins can create Instructor and Staff accounts. Public signup is limited to Learners and Parents.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant={open ? "outline" : "default"}
          size="sm"
          onClick={() => {
            setOpen((v) => !v);
            setErrorMsg(null);
            setSuccessMsg(null);
          }}
        >
          {open ? "Close" : "Add Account"}
        </Button>
      </CardHeader>

      {open && (
        <CardContent className="border-t border-slate-100 p-5">
          <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-600">Full Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder="e.g. Rajesh Kulkarni"
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="rajesh@firstgear.in"
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">Phone</label>
              <input
                type="tel"
                required
                minLength={8}
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+919820000099"
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">Temporary Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                placeholder="Min 6 characters"
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">Role</label>
              <select
                value={form.role}
                onChange={(e) =>
                  setForm({ ...form, role: e.target.value as "INSTRUCTOR" | "STAFF" })
                }
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                <option value="INSTRUCTOR">Instructor</option>
                <option value="STAFF">Staff (Office)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">Gender</label>
              <select
                value={form.gender}
                onChange={(e) =>
                  setForm({ ...form, gender: e.target.value as "MALE" | "FEMALE" | "OTHER" })
                }
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">Shift</label>
              <select
                value={form.shift}
                onChange={(e) =>
                  setForm({
                    ...form,
                    shift: e.target.value as "MORNING" | "EVENING" | "FULL_DAY",
                  })
                }
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900"
              >
                <option value="MORNING">Morning</option>
                <option value="EVENING">Evening</option>
                <option value="FULL_DAY">Full Day</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600">Hourly Rate (₹)</label>
              <input
                type="number"
                min={0}
                value={form.hourly_rate}
                onChange={(e) => setForm({ ...form, hourly_rate: Number(e.target.value) || 0 })}
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 tabular-nums"
              />
            </div>

            {form.role === "INSTRUCTOR" && (
              <div className="flex flex-wrap items-center gap-4 pt-5 text-sm text-slate-700">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.can_teach_car}
                    onChange={(e) => setForm({ ...form, can_teach_car: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  Can teach Car
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.can_teach_scooter}
                    onChange={(e) => setForm({ ...form, can_teach_scooter: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600"
                  />
                  Can teach Scooter
                </label>
              </div>
            )}

            <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" disabled={submitting} className="bg-blue-600 hover:bg-blue-700">
                {submitting ? "Creating..." : `Create ${form.role === "INSTRUCTOR" ? "Instructor" : "Staff"} Account`}
              </Button>
              {errorMsg && <p className="text-xs font-medium text-red-700">{errorMsg}</p>}
              {successMsg && <p className="text-xs font-medium text-emerald-700">{successMsg}</p>}
            </div>
          </form>
        </CardContent>
      )}
    </Card>
  );
}

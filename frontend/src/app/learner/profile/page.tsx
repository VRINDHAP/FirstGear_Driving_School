"use client";

import { type FormEvent, useEffect, useState } from "react";
import {
  useLearnerProfile,
  useUpdateLearnerProfile,
} from "@/features/learner/hooks/use-learner-profile";

export default function LearnerProfilePage() {
  const { data: profile, isLoading, isError, refetch } = useLearnerProfile();
  const updateProfile = useUpdateLearnerProfile();

  const [address, setAddress] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const [needsPickup, setNeedsPickup] = useState(false);
  const [prefersFemale, setPrefersFemale] = useState(false);
  const [hasExistingLL, setHasExistingLL] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setAddress(profile.address ?? "");
      setPickupAddress(profile.pickup_address ?? "");
      setNeedsPickup(profile.needs_pickup);
      setPrefersFemale(profile.prefers_female_instructor);
      setHasExistingLL(profile.has_existing_ll);
    }
  }, [profile]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    await updateProfile.mutateAsync({
      address,
      pickup_address: pickupAddress,
      needs_pickup: needsPickup,
      prefers_female_instructor: prefersFemale,
      has_existing_ll: hasExistingLL,
    });
    setSavedMsg("Profile updated successfully.");
  };

  if (isLoading) {
    return (
      <div className="max-w-xl space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
        <div className="h-64 animate-pulse rounded-lg border border-slate-200 bg-white" />
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="max-w-xl rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        <p className="font-medium">Could not load your profile.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-2 rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            My Profile
          </h1>
          <p className="text-sm text-slate-500">
            Manage your pickup address and instructor preferences.
          </p>
        </div>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
            profile.kyc_verified
              ? "bg-emerald-50 text-emerald-700"
              : "bg-slate-100 text-slate-600"
          }`}
        >
          {profile.kyc_verified ? "KYC_VERIFIED" : "KYC_PENDING"}
        </span>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-slate-500">Full Name</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {profile.full_name}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Phone</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {profile.phone}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-medium text-slate-500">Email</dt>
            <dd className="mt-1 text-sm font-medium text-slate-900">
              {profile.email}
            </dd>
          </div>
        </dl>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div>
          <label className="block text-sm font-medium text-slate-900">
            Home Address
          </label>
          <textarea
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Enter your residential address"
            className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-900">
            Pickup Address
          </label>
          <textarea
            rows={2}
            value={pickupAddress}
            onChange={(e) => setPickupAddress(e.target.value)}
            placeholder="Where should the instructor pick you up?"
            className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="space-y-3 pt-1">
          <label className="flex items-center gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={needsPickup}
              onChange={(e) => setNeedsPickup(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            I need home pickup for my lessons
          </label>

          <label className="flex items-center gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={prefersFemale}
              onChange={(e) => setPrefersFemale(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            Prefer a woman instructor
          </label>

          <label className="flex items-center gap-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={hasExistingLL}
              onChange={(e) => setHasExistingLL(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600"
            />
            I already have a Learner&apos;s Licence (LL)
          </label>
        </div>

        {savedMsg && (
          <p className="rounded-md bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700">
            {savedMsg}
          </p>
        )}

        {updateProfile.isError && (
          <p className="rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            Failed to save changes. Please try again.
          </p>
        )}

        <button
          type="submit"
          disabled={updateProfile.isPending}
          className="inline-flex items-center justify-center rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {updateProfile.isPending ? "Saving..." : "Save Changes"}
        </button>
      </form>
    </div>
  );
}

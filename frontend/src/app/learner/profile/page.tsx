"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  PenTool,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { learnerApi } from "@/features/learner/api";
import {
  useLearnerProfile,
  useSaveSignature,
  useUpdateLearnerProfile,
} from "@/features/learner/hooks/use-learner-profile";
import { ErrorCard, LoadingCards } from "@/features/learner/components/state-views";
import { cn } from "@/lib/utils";
import type { GenderType } from "@/types/shared";

type DocKey = "id_proof_url" | "address_proof_url" | "photo_url";

const DOC_TYPES: { key: DocKey; label: string; hint: string }[] = [
  { key: "id_proof_url", label: "ID Proof", hint: "Aadhaar, PAN, or Passport" },
  { key: "address_proof_url", label: "Address Proof", hint: "Aadhaar, Utility Bill, or Rent Agreement" },
  { key: "photo_url", label: "Passport Photo", hint: "Clear recent front-facing photo" },
];

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_FILE_BYTES = 5 * 1024 * 1024;

function computeAge(dobStr: string | null): number | null {
  if (!dobStr) return null;
  const dob = new Date(`${dobStr}T00:00:00Z`);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getUTCFullYear() - dob.getUTCFullYear();
  const m = now.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < dob.getUTCDate())) age -= 1;
  return age >= 0 ? age : null;
}

export default function LearnerProfilePage() {
  const queryClient = useQueryClient();
  const { data: profile, isLoading, isError, refetch } = useLearnerProfile();
  const updateProfile = useUpdateLearnerProfile();
  const saveSignature = useSaveSignature();

  const [dob, setDob] = useState("");
  const [address, setAddress] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const [needsPickup, setNeedsPickup] = useState(false);
  const [prefersFemale, setPrefersFemale] = useState(false);
  const [hasExistingLL, setHasExistingLL] = useState(false);
  const [gender, setGender] = useState<GenderType>("OTHER");

  const [banner, setBanner] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [uploadingKey, setUploadingKey] = useState<DocKey | null>(null);
  const [removingKey, setRemovingKey] = useState<DocKey | null>(null);

  // Digital signature pad
  const [showSigPad, setShowSigPad] = useState(false);
  const [hasDrawnStroke, setHasDrawnStroke] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    if (!profile) return;
    setDob(profile.date_of_birth ?? "");
    setAddress(profile.address ?? "");
    setPickupAddress(profile.pickup_address ?? "");
    setNeedsPickup(Boolean(profile.needs_pickup));
    setPrefersFemale(Boolean(profile.prefers_female_instructor));
    setHasExistingLL(Boolean(profile.has_existing_ll));
    setGender((profile.gender as GenderType) || "OTHER");
  }, [profile]);

  // High-DPI canvas initialization so strokes are razor-sharp and never offset.
  useEffect(() => {
    if (!showSigPad || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.max(window.devicePixelRatio || 1, 1);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.scale(dpr, dpr);
      ctx.strokeStyle = "#09090B";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
    }
    setHasDrawnStroke(false);
  }, [showSigPad]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const pt = getPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    if (!hasDrawnStroke) setHasDrawnStroke(true);
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawnStroke(false);
  };

  const handleSaveSignature = async () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawnStroke) {
      setBanner({ kind: "error", text: "Please draw your signature before saving." });
      return;
    }
    setBanner(null);
    try {
      const dataUrl = canvas.toDataURL("image/png");
      await saveSignature.mutateAsync(dataUrl);
      await queryClient.invalidateQueries({ queryKey: ["learner", "profile"] });
      await queryClient.invalidateQueries({ queryKey: ["learner", "dashboard"] });
      setShowSigPad(false);
      setBanner({
        kind: "success",
        text: "Signature saved. Verification status updated automatically.",
      });
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not save signature.",
      });
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    setBanner(null);
    try {
      await updateProfile.mutateAsync({
        date_of_birth: dob || null,
        address: address.trim(),
        pickup_address: pickupAddress.trim(),
        needs_pickup: needsPickup,
        prefers_female_instructor: prefersFemale,
        has_existing_ll: hasExistingLL,
        gender,
      });
      await queryClient.invalidateQueries({ queryKey: ["learner", "dashboard"] });
      setBanner({ kind: "success", text: "Profile details saved." });
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Failed to save profile changes.",
      });
    }
  };

  const handleFileSelect = async (key: DocKey, file: File | null) => {
    if (!file) return;
    setBanner(null);

    if (!ALLOWED_TYPES.includes(file.type)) {
      setBanner({ kind: "error", text: "Only JPG, PNG, WebP images or PDF files are allowed." });
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setBanner({ kind: "error", text: "File must be 5 MB or smaller." });
      return;
    }

    setUploadingKey(key);
    try {
      await learnerApi.uploadDocumentFile(key, file);
      await queryClient.invalidateQueries({ queryKey: ["learner", "profile"] });
      await queryClient.invalidateQueries({ queryKey: ["learner", "dashboard"] });
      const label = DOC_TYPES.find((d) => d.key === key)?.label || "Document";
      setBanner({ kind: "success", text: `${label} uploaded and saved.` });
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Document upload failed.",
      });
    } finally {
      setUploadingKey(null);
    }
  };

  const handleRemoveDocument = async (key: DocKey) => {
    setBanner(null);
    setRemovingKey(key);
    try {
      await learnerApi.saveDocuments({ [key]: "" });
      await queryClient.invalidateQueries({ queryKey: ["learner", "profile"] });
      await queryClient.invalidateQueries({ queryKey: ["learner", "dashboard"] });
      setBanner({ kind: "success", text: "Document removed. Upload a replacement to complete KYC." });
    } catch (err) {
      setBanner({
        kind: "error",
        text: err instanceof Error ? err.message : "Could not remove document.",
      });
    } finally {
      setRemovingKey(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-8 w-48 animate-pulse rounded bg-zinc-200" />
        <LoadingCards count={3} height="h-44" />
      </div>
    );
  }

  if (isError || !profile) {
    return <ErrorCard message="Could not load your profile." onRetry={() => refetch()} />;
  }

  const kyc = profile.kyc_summary ?? {
    kyc_status: profile.kyc_verified
      ? "VERIFIED"
      : profile.id_proof_url &&
          profile.address_proof_url &&
          profile.photo_url &&
          profile.digital_signature_url
        ? "UNDER_REVIEW"
        : "INCOMPLETE",
    checklist: [
      { key: "id_proof_url", label: "ID Proof", done: Boolean(profile.id_proof_url) },
      { key: "address_proof_url", label: "Address Proof", done: Boolean(profile.address_proof_url) },
      { key: "photo_url", label: "Passport Photo", done: Boolean(profile.photo_url) },
      { key: "digital_signature_url", label: "Digital Signature", done: Boolean(profile.digital_signature_url) },
    ],
    completed_count: [
      profile.id_proof_url,
      profile.address_proof_url,
      profile.photo_url,
      profile.digital_signature_url,
    ].filter(Boolean).length,
    total_required: 4,
    completion_percent: 0,
    missing_items: [],
  };
  const pct = Math.round((kyc.completed_count / kyc.total_required) * 100);
  const age = computeAge(profile.date_of_birth);

  const inputClass =
    "mt-1 w-full rounded-lg border border-zinc-200 bg-zinc-50/70 px-3 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none";

  return (
    <div className="space-y-6">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-bold tracking-tight text-zinc-950">Profile &amp; KYC</h1>
        <p className="mt-0.5 text-sm text-zinc-500">
          Your account details, documents, and enrollment signature.
        </p>
      </div>

      {banner && (
        <div
          role={banner.kind === "error" ? "alert" : "status"}
          className={cn(
            "flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm",
            banner.kind === "error"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-emerald-200 bg-emerald-50 text-emerald-900"
          )}
        >
          {banner.kind === "error" ? (
            <AlertCircle className="h-4 w-4 shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Top Black Cards Grid: Account Identity + KYC Verification Status */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Black Account Details Card */}
        <section className="rounded-2xl border border-zinc-950 bg-zinc-950 p-6 text-white shadow-md lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                Account Details
              </p>
              <h2 className="mt-1.5 text-xl font-bold tracking-tight text-white">
                {profile.full_name}
              </h2>
            </div>

            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide",
                kyc.kyc_status === "VERIFIED" && "bg-emerald-500/20 text-emerald-300",
                kyc.kyc_status === "UNDER_REVIEW" && "bg-amber-500/20 text-amber-300",
                kyc.kyc_status === "INCOMPLETE" && "bg-zinc-800 text-zinc-300"
              )}
            >
              {kyc.kyc_status === "VERIFIED" ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" /> Verified
                </>
              ) : kyc.kyc_status === "UNDER_REVIEW" ? (
                <>
                  <Clock className="h-3.5 w-3.5" /> Under Review
                </>
              ) : (
                "Incomplete"
              )}
            </span>
          </div>

          <dl className="mt-6 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-zinc-800 pt-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-zinc-400">Email</dt>
              <dd className="mt-1 truncate font-medium text-white">{profile.email}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-zinc-400">Phone</dt>
              <dd className="mt-1 font-medium tabular-nums text-white">{profile.phone}</dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-zinc-400">Gender</dt>
              <dd className="mt-1 font-medium capitalize text-white">
                {profile.gender ? profile.gender.toLowerCase() : "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-zinc-400">Date of Birth</dt>
              <dd className="mt-1 font-medium tabular-nums text-white">
                {profile.date_of_birth
                  ? `${profile.date_of_birth}${age !== null ? ` (${age} yrs)` : ""}`
                  : "Not set"}
              </dd>
            </div>
          </dl>
        </section>

        {/* Black KYC Checklist Card */}
        <aside className="flex flex-col justify-between rounded-2xl border border-zinc-950 bg-zinc-950 p-6 text-white shadow-md lg:col-span-5">
          <div>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
                KYC Progress
              </p>
              <span className="text-sm font-bold tabular-nums text-white">
                {kyc.completed_count} / {kyc.total_required}
              </span>
            </div>

            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-800">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  kyc.kyc_status === "VERIFIED"
                    ? "bg-emerald-400"
                    : kyc.kyc_status === "UNDER_REVIEW"
                      ? "bg-amber-400"
                      : "bg-white"
                )}
                style={{ width: `${pct}%` }}
              />
            </div>

            <ul className="mt-5 space-y-2.5 text-xs">
              {kyc.checklist.map((item) => (
                <li key={item.key} className="flex items-center justify-between">
                  <span className={item.done ? "font-medium text-white" : "text-zinc-400"}>
                    {item.label}
                  </span>
                  {item.done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <span className="text-[10px] font-semibold uppercase text-zinc-500">
                      Pending
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <p className="mt-5 border-t border-zinc-800 pt-3.5 text-[11px] leading-relaxed text-zinc-400">
            {kyc.kyc_status === "VERIFIED"
              ? "Approved by FirstGear. Replacing any document resets KYC to Under Review."
              : kyc.kyc_status === "UNDER_REVIEW"
                ? "All 4 items submitted. The FirstGear desk will verify your KYC shortly."
                : "Upload all 3 documents and add your signature to submit KYC for review."}
          </p>
        </aside>
      </div>

      {/* Contact & Preferences Form (cleanly separated from uploads) */}
      <form
        onSubmit={handleProfileSave}
        className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-base font-bold text-zinc-950">Personal &amp; Pickup Details</h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-dob" className="text-xs font-medium text-zinc-600">
              Date of Birth
            </label>
            <input
              id="prof-dob"
              type="date"
              max={new Date().toISOString().slice(0, 10)}
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              className={cn(inputClass, "h-10")}
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-zinc-600">Gender</span>
            <div className="mt-1 grid grid-cols-3 gap-1.5 rounded-lg bg-zinc-100 p-1">
              {(
                [
                  { value: "FEMALE", label: "Female" },
                  { value: "MALE", label: "Male" },
                  { value: "OTHER", label: "Other" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setGender(opt.value)}
                  className={cn(
                    "fg-press h-8 rounded-md text-xs font-medium transition-colors",
                    gender === opt.value
                      ? "bg-zinc-950 text-white"
                      : "text-zinc-600 hover:text-zinc-950"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="prof-addr" className="text-xs font-medium text-zinc-600">
              Home Address
            </label>
            <textarea
              id="prof-addr"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Your residential address"
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="prof-pickup" className="text-xs font-medium text-zinc-600">
              Pickup Address
            </label>
            <textarea
              id="prof-pickup"
              rows={2}
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              placeholder="Where the instructor picks you up"
              className={inputClass}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-x-6 gap-y-2 border-t border-zinc-100 pt-3 text-xs font-medium text-zinc-700">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={needsPickup}
              onChange={(e) => setNeedsPickup(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-zinc-950"
            />
            Need home pickup
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={prefersFemale}
              onChange={(e) => setPrefersFemale(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-zinc-950"
            />
            Prefer woman instructor
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={hasExistingLL}
              onChange={(e) => setHasExistingLL(e.target.checked)}
              className="h-4 w-4 rounded border-zinc-300 accent-zinc-950"
            />
            Already have Learner&apos;s Licence (LL)
          </label>
        </div>

        <button
          type="submit"
          disabled={updateProfile.isPending}
          className="fg-press inline-flex h-10 items-center justify-center rounded-lg bg-zinc-950 px-5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-60"
        >
          {updateProfile.isPending ? "Saving..." : "Save Changes"}
        </button>
      </form>

      {/* Real KYC Documents Upload Card */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-zinc-950">KYC Documents</h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            JPG, PNG, WebP, or PDF up to 5 MB. Uploaded once for RTO paperwork.
          </p>
        </div>

        <div className="space-y-3">
          {DOC_TYPES.map(({ key, label, hint }) => {
            const url = profile[key] as string | null;
            const isPdf = Boolean(url && (url.includes("application/pdf") || url.toLowerCase().endsWith(".pdf")));
            const busy = uploadingKey === key || removingKey === key;

            return (
              <div
                key={key}
                className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-zinc-200 bg-white">
                    {url ? (
                      isPdf ? (
                        <FileText className="h-5 w-5 text-zinc-700" />
                      ) : (
                        <img src={url} alt={label} className="h-full w-full object-cover" />
                      )
                    ) : (
                      <Upload className="h-4 w-4 text-zinc-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-zinc-950">{label}</p>
                      {url && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Saved
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-zinc-500">{hint}</p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <input
                    id={`kyc-file-${key}`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="sr-only"
                    disabled={busy}
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      e.target.value = "";
                      void handleFileSelect(key, f);
                    }}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => document.getElementById(`kyc-file-${key}`)?.click()}
                    className="fg-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-900 hover:border-zinc-950 disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploadingKey === key ? "Uploading..." : url ? "Replace" : "Upload"}
                  </button>

                  {url && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRemoveDocument(key)}
                      aria-label={`Remove ${label}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 hover:border-red-300 hover:text-red-600 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Digital Signature Card */}
      <section className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-zinc-950">Digital Signature</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              {profile.enrollment_signed_at
                ? `Signed on ${new Date(profile.enrollment_signed_at).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })}`
                : "Sign to complete your enrollment KYC."}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowSigPad(true)}
            className="fg-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-950 bg-zinc-950 px-3.5 text-xs font-semibold text-white hover:bg-zinc-800"
          >
            <PenTool className="h-3.5 w-3.5" />
            {profile.digital_signature_url ? "Re-sign" : "Add Signature"}
          </button>
        </div>

        {profile.digital_signature_url && (
          <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-50 p-3">
            <img
              src={profile.digital_signature_url}
              alt="Saved digital signature"
              className="max-h-20 w-auto"
            />
          </div>
        )}
      </section>

      {/* High-DPI Signature Modal */}
      {showSigPad && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Digital signature pad"
        >
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl">
            <div className="flex items-center justify-between bg-zinc-950 px-5 py-3.5 text-white">
              <h3 className="text-sm font-bold">Sign Below</h3>
              <button
                type="button"
                onClick={() => setShowSigPad(false)}
                aria-label="Close signature pad"
                className="rounded p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-4">
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="h-48 w-full touch-none rounded-xl border border-dashed border-zinc-300 bg-zinc-50"
              />
              <p className="mt-2 text-center text-[11px] text-zinc-500">
                Use your mouse, trackpad, or finger to sign clearly.
              </p>
            </div>
            <div className="flex gap-2 border-t border-zinc-200 px-4 py-3">
              <button
                type="button"
                onClick={clearCanvas}
                className="h-10 flex-1 rounded-lg border border-zinc-300 bg-white text-xs font-semibold text-zinc-800 hover:bg-zinc-50"
              >
                Clear
              </button>
              <button
                type="button"
                disabled={!hasDrawnStroke || saveSignature.isPending}
                onClick={() => void handleSaveSignature()}
                className="h-10 flex-1 rounded-lg bg-zinc-950 text-xs font-semibold text-white hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-500"
              >
                {saveSignature.isPending ? "Saving..." : "Save Signature"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

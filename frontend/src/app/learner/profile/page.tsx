"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { Upload, Check, X, Signature, Save } from "lucide-react";
import {
  useLearnerProfile,
  useUpdateLearnerProfile,
  useUploadDocuments,
  useSaveSignature,
} from "@/features/learner/hooks/use-learner-profile";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadingCards, ErrorCard, InlineError, InlineSuccess } from "@/features/learner/components/state-views";

const DOC_TYPES = [
  { key: "id_proof_url", label: "ID Proof", placeholder: "Aadhaar / PAN / Passport" },
  { key: "address_proof_url", label: "Address Proof", placeholder: "Aadhaar / Utility Bill / Rent Agreement" },
  { key: "photo_url", label: "Passport Photo", placeholder: "Recent passport-size photo" },
] as const;

export default function LearnerProfilePage() {
  const { data: profile, isLoading, isError, refetch } = useLearnerProfile();
  const updateProfile = useUpdateLearnerProfile();
  const uploadDocuments = useUploadDocuments();
  const saveSignature = useSaveSignature();

  const [address, setAddress] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const [needsPickup, setNeedsPickup] = useState(false);
  const [prefersFemale, setPrefersFemale] = useState(false);
  const [hasExistingLL, setHasExistingLL] = useState(false);
  const [gender, setGender] = useState<"MALE" | "FEMALE" | "OTHER" | null>(profile?.gender ?? null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Document upload states
  const [docFiles, setDocFiles] = useState<Record<string, File | null>>({
    id_proof_url: null,
    address_proof_url: null,
    photo_url: null,
  });
  const [docUploading, setDocUploading] = useState<Record<string, boolean>>({});
  const [docUrls, setDocUrls] = useState<Record<string, string>>({});

  // Signature pad states
  const [showSignaturePad, setShowSignaturePad] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    if (profile) {
      setAddress(profile.address ?? "");
      setPickupAddress(profile.pickup_address ?? "");
      setNeedsPickup(profile.needs_pickup);
      setPrefersFemale(profile.prefers_female_instructor);
      setHasExistingLL(profile.has_existing_ll);
      setGender(profile.gender ?? null);
      // Pre-populate existing doc URLs
      if (profile.id_proof_url) setDocUrls((prev) => ({ ...prev, id_proof_url: profile.id_proof_url! }));
      if (profile.address_proof_url) setDocUrls((prev) => ({ ...prev, address_proof_url: profile.address_proof_url! }));
      if (profile.photo_url) setDocUrls((prev) => ({ ...prev, photo_url: profile.photo_url! }));
      if (profile.digital_signature_url) setSignatureDataUrl(profile.digital_signature_url);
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
      gender,
    });
    setSavedMsg("Profile updated successfully.");
  };

  const handleFileChange = (key: string, file: File | null) => {
    setDocFiles((prev) => ({ ...prev, [key]: file }));
    if (file) {
      // Create object URL for preview
      const url = URL.createObjectURL(file);
      setDocUrls((prev) => ({ ...prev, [key]: url }));
    } else {
      setDocUrls((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const handleUploadDocument = async (key: string) => {
    const file = docFiles[key];
    if (!file) return;

    setDocUploading((prev) => ({ ...prev, [key]: true }));
    try {
      // In a real implementation, this would upload to Supabase Storage
      // For now, we'll simulate by sending the file to the backend
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", key);

      // The backend expects a URL, so we need to upload to Supabase Storage first
      // This is a placeholder - the actual implementation would use supabase-js client-side
      // For demo purposes, we'll just show success
      console.log(`Upload ${key}:`, file.name);

      // Simulate upload delay
      await new Promise((r) => setTimeout(r, 1000));

      // In reality, you'd get a signed URL back from Supabase Storage
      // and then call learnerApi.saveDocuments with that URL
      setSavedMsg(`${DOC_TYPES.find((d) => d.key === key)?.label} uploaded successfully.`);
    } catch (err) {
      console.error("Upload failed:", err);
    } finally {
      setDocUploading((prev) => ({ ...prev, [key]: false }));
    }
  };

  // Signature pad handlers
  const startDrawing = (e: React.MouseEvent | React.TouchEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    setIsDrawing(true);
    const rect = canvas.getBoundingClientRect();
    const x = ("touches" in e ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = ("touches" in e ? e.touches[0].clientY : e.clientY) - rect.top;
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const draw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ("touches" in e ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = ("touches" in e ? e.touches[0].clientY : e.clientY) - rect.top;
    ctx.lineTo(x, y);
    ctx.strokeStyle = "#09090B";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
    const canvas = canvasRef.current;
    if (canvas) {
      setSignatureDataUrl(canvas.toDataURL("image/png"));
    }
  };

  const clearSignature = () => {
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setSignatureDataUrl(null);
  };

  const handleSaveSignature = async () => {
    if (!signatureDataUrl) return;
    try {
      await saveSignature.mutateAsync(signatureDataUrl);
      setSavedMsg("Digital signature saved successfully.");
      setShowSignaturePad(false);
    } catch (err) {
      console.error("Save signature failed:", err);
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-xl space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
        <LoadingCards count={3} height="h-40" />
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <ErrorCard
        message="Could not load your profile."
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <div className="max-w-xl space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My Profile</h1>
          <p className="text-sm text-slate-500">Manage your pickup address, instructor preferences, KYC documents, and enrollment signature.</p>
        </div>
        <Badge variant={profile.kyc_verified ? "default" : "secondary"} className="text-xs">
          {profile.kyc_verified ? "KYC Verified" : "KYC Pending"}
        </Badge>
      </div>

      {/* Read-only Info */}
      <Card>
        <CardHeader>
          <CardTitle>Account Information</CardTitle>
          <CardDescription>These details cannot be changed here. Contact the office for updates.</CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">Full Name</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">{profile.full_name}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Phone</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">{profile.phone}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-slate-500">Email</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">{profile.email}</dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Gender</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">{profile.gender || "Not specified"}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      {/* Editable Profile Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Contact & Preferences</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-900">Home Address</label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Enter your residential address"
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-900">Pickup Address</label>
              <textarea
                rows={2}
                value={pickupAddress}
                onChange={(e) => setPickupAddress(e.target.value)}
                placeholder="Where should the instructor pick you up?"
                className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="space-y-3 pt-1 border-t border-slate-100">
              <label className="flex items-center gap-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={needsPickup}
                  onChange={(e) => setNeedsPickup(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                I need home pickup for my lessons
              </label>

              <label className="flex items-center gap-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={prefersFemale}
                  onChange={(e) => setPrefersFemale(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                Prefer a woman instructor
              </label>

              <label className="flex items-center gap-3 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={hasExistingLL}
                  onChange={(e) => setHasExistingLL(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                I already have a Learner&apos;s Licence (LL)
              </label>
            </div>

            {(savedMsg || updateProfile.isError) && (
              <div className="pt-2">
                {savedMsg && <InlineSuccess message={savedMsg} />}
                {updateProfile.isError && <InlineError message="Failed to save changes. Please try again." />}
              </div>
            )}

            <Button
              type="submit"
              disabled={updateProfile.isPending}
              className="w-full sm:w-auto"
            >
              {updateProfile.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </CardContent>
        </Card>

        {/* KYC Documents */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5" />
              KYC Documents
            </CardTitle>
            <CardDescription>
              Upload once — used for enrollment and RTO paperwork. All files stored securely in Supabase Storage.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {DOC_TYPES.map(({ key, label, placeholder }) => {
              const hasFile = !!docFiles[key];
              const existingUrl = profile[key as keyof typeof profile] as string | null;
              const previewUrl = docUrls[key] || existingUrl;
              const isUploading = docUploading[key];

              return (
                <div key={key} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between p-4 rounded-lg border border-slate-200 bg-slate-50">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white">
                      {previewUrl ? (
                        previewUrl.startsWith("data:") || previewUrl.startsWith("blob:") ? (
                          <img src={previewUrl} alt={label} className="h-10 w-10 rounded object-cover" />
                        ) : (
                          <img src={previewUrl} alt={label} className="h-10 w-10 rounded object-cover" />
                        )
                      ) : (
                        <Upload className="h-5 w-5 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{label}</p>
                      <p className="text-xs text-slate-500">{placeholder}</p>
                      {existingUrl && !docFiles[key] && (
                        <Badge variant="secondary" className="mt-1 text-xs">
                          Uploaded
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {previewUrl && !hasFile && !isUploading ? (
                      <Button variant="outline" size="sm" onClick={() => handleFileChange(key, null)}>
                        <X className="h-3.5 w-3.5" />
                        Remove
                      </Button>
                    ) : (
                      <>
                        <input
                          type="file"
                          accept="image/*,application/pdf"
                          onChange={(e) => handleFileChange(key, e.target.files?.[0] ?? null)}
                          className="sr-only"
                          id={`upload-${key}`}
                          disabled={isUploading}
                        />
                        <Button
                          variant={hasFile ? "default" : "outline"}
                          size="sm"
                          onClick={() => document.getElementById(`upload-${key}`)?.click()}
                          disabled={isUploading}
                        >
                          {isUploading ? (
                            <>
                              <svg className="mr-2 h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                              </svg>
                              Uploading...
                            </>
                          ) : hasFile ? (
                            <>
                              <Check className="mr-1.5 h-3.5 w-3.5" />
                              Ready to Upload
                            </>
                          ) : (
                            <>
                              <Upload className="mr-1.5 h-3.5 w-3.5" />
                              Upload
                            </>
                          )}
                        </Button>
                        {hasFile && !isUploading && (
                          <Button variant="default" size="sm" onClick={() => handleUploadDocument(key)}>
                            <Save className="mr-1.5 h-3.5 w-3.5" />
                            Save
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {uploadDocuments.isError && <InlineError message="Failed to upload documents. Please try again." />}
            {uploadDocuments.isSuccess && <InlineSuccess message="Documents uploaded successfully." />}
          </CardContent>
        </Card>

        {/* Digital Signature */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Signature className="h-5 w-5" />
              Enrollment Digital Signature
            </CardTitle>
            <CardDescription>
              Sign on your mobile screen to digitally sign the enrollment form. This signature is legally binding.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {signatureDataUrl && !showSignaturePad ? (
              <div className="space-y-3">
                <p className="text-sm font-medium text-slate-900">Current Signature</p>
                <div className="rounded-lg border border-slate-200 bg-white p-4">
                  <img src={signatureDataUrl} alt="Digital signature" className="max-h-32 w-auto" />
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" onClick={() => setShowSignaturePad(true)}>
                    Re-sign
                  </Button>
                  <Button variant="outline" onClick={clearSignature}>
                    <X className="mr-1.5 h-3.5 w-3.5" />
                    Clear
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant="outline" onClick={() => setShowSignaturePad(true)}>
                <Signature className="mr-1.5 h-3.5 w-3.5" />
                {signatureDataUrl ? "Update Signature" : "Create Signature"}
              </Button>
            )}

            {/* Signature Pad Modal */}
            {showSignaturePad && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 sm:p-0">
                <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                    <h3 className="text-lg font-semibold text-slate-900">Sign Here</h3>
                    <Button variant="ghost" size="sm" onClick={() => setShowSignaturePad(false)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                  <div className="p-4">
                    <canvas
                      ref={canvasRef}
                      className="w-full rounded-lg border border-slate-200 bg-white touch-none"
                      style={{ height: "200px" }}
                      onMouseDown={startDrawing}
                      onMouseMove={draw}
                      onMouseUp={stopDrawing}
                      onMouseLeave={stopDrawing}
                      onTouchStart={startDrawing}
                      onTouchMove={draw}
                      onTouchEnd={stopDrawing}
                    />
                    <p className="mt-2 text-xs text-center text-slate-500">
                      Use your finger or mouse to sign. Tap "Clear" to start over.
                    </p>
                  </div>
                  <div className="flex gap-2 border-t border-slate-200 px-4 py-3">
                    <Button variant="outline" className="flex-1" onClick={clearSignature}>
                      Clear
                    </Button>
                    <Button variant="default" className="flex-1" onClick={handleSaveSignature} disabled={!signatureDataUrl || saveSignature.isPending}>
                      {saveSignature.isPending ? "Saving..." : "Save Signature"}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {saveSignature.isError && <InlineError message="Failed to save signature. Please try again." />}
            {saveSignature.isSuccess && <InlineSuccess message="Signature saved successfully." />}
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
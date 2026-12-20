"use client";

import { useState } from "react";
import { AlertCircle, ArrowRight, CheckCircle2 } from "lucide-react";
import { apiRequest } from "@/lib/api-client";

type CourseCode = "TWO_WHEELER" | "CAR_LEARNER" | "CAR_LICENCE" | "REFRESHER";

export function EnquiryForm() {
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState<"FEMALE" | "MALE" | "OTHER">("OTHER");
  const [courseCode, setCourseCode] = useState<CourseCode>("CAR_LICENCE");
  const [timeSlot, setTimeSlot] = useState("Morning (6 AM – 12 PM)");
  const [wantsTrial, setWantsTrial] = useState(false);
  const [femaleInstructor, setFemaleInstructor] = useState(false);
  const [needsPickup, setNeedsPickup] = useState(false);
  const [pickupAddress, setPickupAddress] = useState("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedName, setSubmittedName] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await apiRequest("/public/enquiries", {
        method: "POST",
        body: JSON.stringify({
          full_name: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          gender,
          course_code: courseCode,
          preferred_time_slot: timeSlot,
          wants_trial_first: wantsTrial,
          prefers_female_instructor: femaleInstructor,
          needs_pickup: needsPickup,
          pickup_address: needsPickup ? pickupAddress.trim() || null : null,
          notes: notes.trim() || null,
        }),
      });
      setSubmittedName(fullName.trim());
      setFullName("");
      setPhone("");
      setEmail("");
      setGender("OTHER");
      setPickupAddress("");
      setNotes("");
      setWantsTrial(false);
      setFemaleInstructor(false);
      setNeedsPickup(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit your enquiry.");
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedName) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        <h3 className="mt-3 text-xl font-bold tracking-tight text-emerald-950">
          Enquiry received, {submittedName}!
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-sm text-emerald-800">
          Our FirstGear Pune team will call you shortly to confirm your slot or trial lesson.
        </p>
        <button
          type="button"
          onClick={() => setSubmittedName(null)}
          className="fg-press mt-5 inline-flex h-10 items-center justify-center rounded-lg border border-emerald-300 bg-white px-5 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
        >
          Send another enquiry
        </button>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="enq-name" className="text-xs font-semibold text-zinc-700">
            Full Name *
          </label>
          <input
            id="enq-name"
            type="text"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Your full name"
            className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="enq-phone" className="text-xs font-semibold text-zinc-700">
            Phone Number *
          </label>
          <input
            id="enq-phone"
            type="tel"
            required
            minLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9876543210"
            className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <label htmlFor="enq-email" className="text-xs font-semibold text-zinc-700">
            Email (optional)
          </label>
          <input
            id="enq-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="enq-course" className="text-xs font-semibold text-zinc-700">
            Interested Course
          </label>
          <select
            id="enq-course"
            value={courseCode}
            onChange={(e) => setCourseCode(e.target.value as CourseCode)}
            className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
          >
            <option value="CAR_LICENCE">Car + Licence (₹10,500)</option>
            <option value="CAR_LEARNER">Car Learner (₹7,500)</option>
            <option value="TWO_WHEELER">Two-Wheeler (₹3,500)</option>
            <option value="REFRESHER">Refresher (₹700/lesson)</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="enq-time" className="text-xs font-semibold text-zinc-700">
            Preferred Time
          </label>
          <select
            id="enq-time"
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value)}
            className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
          >
            <option value="Morning (6 AM – 12 PM)">Morning (6 AM – 12 PM)</option>
            <option value="Afternoon (12 PM – 4 PM)">Afternoon (12 PM – 4 PM)</option>
            <option value="Evening (4 PM – 8 PM)">Evening (4 PM – 8 PM)</option>
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs font-semibold text-zinc-700">Gender</span>
        <div className="grid max-w-xs grid-cols-3 gap-1.5 rounded-lg bg-zinc-100 p-1">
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
              aria-pressed={gender === opt.value}
              className={`fg-press h-8 rounded-md text-xs font-medium transition-colors ${
                gender === opt.value
                  ? "bg-zinc-950 text-white"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2.5 pt-1 text-sm text-zinc-700">
        <label className="inline-flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={wantsTrial}
            onChange={(e) => setWantsTrial(e.target.checked)}
            className="h-4 w-4 rounded border-zinc-300 accent-zinc-950"
          />
          <span>I want a trial lesson first</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={femaleInstructor}
            onChange={(e) => setFemaleInstructor(e.target.checked)}
            className="h-4 w-4 rounded border-zinc-300 accent-zinc-950"
          />
          <span>Prefer a woman instructor</span>
        </label>

        <label className="inline-flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={needsPickup}
            onChange={(e) => setNeedsPickup(e.target.checked)}
            className="h-4 w-4 rounded border-zinc-300 accent-zinc-950"
          />
          <span>Need home pick-up</span>
        </label>
      </div>

      {needsPickup && (
        <div className="space-y-1.5">
          <label htmlFor="enq-pickup" className="text-xs font-semibold text-zinc-700">
            Pick-up Area / Address
          </label>
          <input
            id="enq-pickup"
            type="text"
            value={pickupAddress}
            onChange={(e) => setPickupAddress(e.target.value)}
            placeholder="e.g., Kothrud Depot, Baner, Shivajinagar"
            className="h-11 w-full rounded-lg border border-zinc-300 bg-white px-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
          />
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="enq-notes" className="text-xs font-semibold text-zinc-700">
          Questions or Notes (optional)
        </label>
        <textarea
          id="enq-notes"
          rows={2}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Tell us if you already have a learner's licence or any preferred start date..."
          className="w-full rounded-lg border border-zinc-300 bg-white p-3 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none focus:ring-1 focus:ring-zinc-950"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="fg-press inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-zinc-950 px-6 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60 sm:w-auto"
      >
        {submitting ? "Sending enquiry..." : "Request a Callback"}
        <ArrowRight className="h-4 w-4" />
      </button>
    </form>
  );
}

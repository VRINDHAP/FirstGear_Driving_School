"use client";

// "use client" tells Next.js this page runs in the browser, so we can use
// interactive features like forms, buttons, useState, and useEffect.

import { useEffect, useState, type FormEvent } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { convertEnquiry, createEnquiry, getEnquiries } from "@/features/staff/api";
import type {
  Enquiry,
  EnquiryGender,
  EnquirySource,
  EnquiryStatus,
  VehicleKind,
} from "@/features/staff/types";

// Helper function to turn database gender codes into friendly display text.
function formatGenderLabel(gender: EnquiryGender) {
  if (gender === "MALE") {
    return "Male";
  }
  if (gender === "FEMALE") {
    return "Female";
  }
  return "Other";
}

// Helper function to turn database source codes into friendly display text.
function formatSourceLabel(source: EnquirySource) {
  if (source === "CALL") {
    return "Call";
  }
  if (source === "WALK_IN") {
    return "Walk-in";
  }
  if (source === "WHATSAPP") {
    return "WhatsApp";
  }
  if (source === "WEBSITE") {
    return "Website";
  }
  return source;
}

// Helper function to turn database vehicle codes into friendly display text.
function formatVehicleLabel(vehicleKind: VehicleKind) {
  if (vehicleKind === "CAR") {
    return "Car";
  }
  if (vehicleKind === "SCOOTER") {
    return "Scooter";
  }
  return vehicleKind;
}

// Helper function to pick badge colors based on the enquiry status.
function getStatusBadgeClass(status: EnquiryStatus) {
  if (status === "CONVERTED") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (status === "FOLLOW_UP" || status === "TRIAL_BOOKED") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (status === "LOST") {
    return "border-red-200 bg-red-50 text-red-700";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

export default function StaffEnquiriesPage() {
  // ---- State for the form inputs ----
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [gender, setGender] = useState<EnquiryGender>("OTHER");
  const [source, setSource] = useState<EnquirySource>("CALL");
  const [vehicleKind, setVehicleKind] = useState<VehicleKind>("CAR");
  const [pickupAddress, setPickupAddress] = useState("");
  const [notes, setNotes] = useState("");

  // ---- State for the enquiries list from Supabase ----
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);

  // ---- State for loading, saving, converting, and status messages ----
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // Fetch all enquiries from the backend API and save them in React state.
  async function loadEnquiries() {
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await getEnquiries();
      setEnquiries(response.data || []);
    } catch (error) {
      if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Could not load enquiries. Please try again.");
      }
    } finally {
      setIsLoading(false);
    }
  }

  // Run loadEnquiries() once when this page first opens.
  useEffect(() => {
    loadEnquiries();
  }, []);

  // Called when the staff member submits the "Add New Enquiry" form.
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    // Stop the browser from refreshing the whole page on form submit.
    event.preventDefault();

    setErrorMessage("");
    setSuccessMessage("");

    // Simple client-side check before calling the backend.
    if (fullName.trim() === "") {
      setErrorMessage("Please enter the person's name.");
      return;
    }
    if (phone.trim() === "") {
      setErrorMessage("Please enter a phone number.");
      return;
    }

    setIsSaving(true);

    try {
      // Send the form data to POST /api/v1/staff/enquiries.
      await createEnquiry({
        full_name: fullName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        gender: gender,
        source: source,
        vehicle_kind: vehicleKind,
        pickup_address: pickupAddress.trim(),
        notes: notes.trim(),
      });

      // Clear the form inputs after saving successfully.
      setFullName("");
      setPhone("");
      setEmail("");
      setGender("OTHER");
      setSource("CALL");
      setVehicleKind("CAR");
      setPickupAddress("");
      setNotes("");

      setSuccessMessage("Enquiry saved successfully.");

      // Reload the table so the new enquiry appears at the top.
      await loadEnquiries();
    } catch (error) {
      if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Could not save enquiry. Please try again.");
      }
    } finally {
      setIsSaving(false);
    }
  }

  // Called when the staff member clicks "Convert to Learner" on a row.
  async function handleConvert(enquiryId: string, learnerName: string) {
    setErrorMessage("");
    setSuccessMessage("");
    setConvertingId(enquiryId);

    try {
      // Call POST /api/v1/staff/enquiries/:id/convert.
      await convertEnquiry(enquiryId);
      setSuccessMessage(learnerName + " was converted into an enrolled learner.");

      // Refresh the table so the status changes to CONVERTED.
      await loadEnquiries();
    } catch (error) {
      if (error instanceof Error) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Could not convert enquiry. Please try again.");
      }
    } finally {
      setConvertingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Enquiries
        </h1>
        <p className="text-sm text-slate-500">
          Record new calls, walk-ins, and WhatsApp leads, then convert them into learners in one click.
        </p>
      </div>

      {/* Error Message Banner */}
      {errorMessage !== "" && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {errorMessage}
        </div>
      )}

      {/* Success Message Banner */}
      {successMessage !== "" && (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {successMessage}
        </div>
      )}

      {/* Top Section: Add New Enquiry Form */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Add New Enquiry</CardTitle>
          <CardDescription className="text-slate-500">
            Name and phone number are required. All other fields are optional.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="max-w-2xl space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              {/* Name Input */}
              <div className="space-y-1">
                <label htmlFor="fullName" className="block text-sm font-medium text-slate-700">
                  Name *
                </label>
                <input
                  id="fullName"
                  type="text"
                  value={fullName}
                  onChange={(event) => setFullName(event.target.value)}
                  placeholder="e.g., Rohan Kulkarni"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Phone Input */}
              <div className="space-y-1">
                <label htmlFor="phone" className="block text-sm font-medium text-slate-700">
                  Phone *
                </label>
                <input
                  id="phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="e.g., 9876543210"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Email Input */}
              <div className="space-y-1">
                <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                  Email (Gmail)
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="e.g., rohan@gmail.com"
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>

              {/* Gender Dropdown */}
              <div className="space-y-1">
                <label htmlFor="gender" className="block text-sm font-medium text-slate-700">
                  Gender
                </label>
                <select
                  id="gender"
                  value={gender}
                  onChange={(event) => setGender(event.target.value as EnquiryGender)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              {/* Source Dropdown */}
              <div className="space-y-1">
                <label htmlFor="source" className="block text-sm font-medium text-slate-700">
                  Source
                </label>
                <select
                  id="source"
                  value={source}
                  onChange={(event) => setSource(event.target.value as EnquirySource)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="CALL">Call</option>
                  <option value="WALK_IN">Walk-in</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="WEBSITE">Website</option>
                </select>
              </div>

              {/* Vehicle Type Dropdown */}
              <div className="space-y-1">
                <label htmlFor="vehicleKind" className="block text-sm font-medium text-slate-700">
                  Vehicle Type
                </label>
                <select
                  id="vehicleKind"
                  value={vehicleKind}
                  onChange={(event) => setVehicleKind(event.target.value as VehicleKind)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="CAR">Car</option>
                  <option value="SCOOTER">Scooter</option>
                </select>
              </div>
            </div>

            {/* Pick-up Location Input */}
            <div className="space-y-1">
              <label htmlFor="pickupAddress" className="block text-sm font-medium text-slate-700">
                Pick-up Location
              </label>
              <input
                id="pickupAddress"
                type="text"
                value={pickupAddress}
                onChange={(event) => setPickupAddress(event.target.value)}
                placeholder="e.g., Kothrud Depot, Pune"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* Notes Input */}
            <div className="space-y-1">
              <label htmlFor="notes" className="block text-sm font-medium text-slate-700">
                Notes
              </label>
              <textarea
                id="notes"
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="e.g., Wants morning batch, nervous beginner"
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            {/* Submit Button */}
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-blue-600 text-white hover:bg-blue-700"
            >
              {isSaving ? "Saving..." : "Save Enquiry"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Bottom Section: Enquiries Table */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg text-slate-900">Saved Enquiries</CardTitle>
          <CardDescription className="text-slate-500">
            Showing newest enquiries first.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Loading State */}
          {isLoading && (
            <p className="py-4 text-sm text-slate-500">Loading enquiries...</p>
          )}

          {/* Empty State */}
          {!isLoading && enquiries.length === 0 && (
            <p className="py-4 text-sm text-slate-500">
              No enquiries yet. Use the form above to add the first enquiry.
            </p>
          )}

          {/* Data Table */}
          {!isLoading && enquiries.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">Name</th>
                    <th className="py-2 pr-4 font-medium">Phone</th>
                    <th className="py-2 pr-4 font-medium">Email</th>
                    <th className="py-2 pr-4 font-medium">Gender</th>
                    <th className="py-2 pr-4 font-medium">Source</th>
                    <th className="py-2 pr-4 font-medium">Vehicle Type</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 font-medium">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {enquiries.map((enquiry) => {
                    const isConverted = enquiry.status === "CONVERTED";
                    const isConvertingThisRow = convertingId === enquiry.id;

                    return (
                      <tr key={enquiry.id} className="border-b border-slate-100">
                        <td className="py-3 pr-4 font-medium text-slate-900">
                          {enquiry.full_name}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">{enquiry.phone}</td>
                        <td className="py-3 pr-4 text-slate-700">
                          {enquiry.email || "—"}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {formatGenderLabel(enquiry.gender || "OTHER")}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {formatSourceLabel(enquiry.source)}
                        </td>
                        <td className="py-3 pr-4 text-slate-700">
                          {formatVehicleLabel(enquiry.vehicle_kind)}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge className={getStatusBadgeClass(enquiry.status)}>
                            {enquiry.status}
                          </Badge>
                        </td>
                        <td className="py-3">
                          {!isConverted ? (
                            <Button
                              type="button"
                              size="sm"
                              disabled={isConvertingThisRow}
                              onClick={() => handleConvert(enquiry.id, enquiry.full_name)}
                              className="bg-blue-600 text-white hover:bg-blue-700"
                            >
                              {isConvertingThisRow ? "Converting..." : "Convert to Learner"}
                            </Button>
                          ) : (
                            <span className="text-xs font-medium text-emerald-700">
                              Converted
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// Types for the Staff Portal (Vrindha).
// Field names match the exact column names in database/schema.sql.

// Summary counts shown on the Staff Dashboard.
export interface StaffDashboardSummary {
  pending_enquiries_count: number;
  pending_kyc_count: number;
  expiring_licences_count: number;
  unpaid_invoices_count: number;
}

// Allowed enquiry source values from the `enquiry_source` enum in schema.sql.
export type EnquirySource = "CALL" | "WALK_IN" | "WHATSAPP" | "WEBSITE";

// Allowed enquiry status values from the `enquiry_status` enum in schema.sql.
export type EnquiryStatus =
  | "NEW"
  | "TRIAL_BOOKED"
  | "TRIAL_DONE"
  | "FOLLOW_UP"
  | "CONVERTED"
  | "LOST";

// Allowed vehicle types from the `vehicle_type` enum in schema.sql.
export type VehicleKind = "CAR" | "SCOOTER";

// Shape of one row coming back from the `enquiries` table in Supabase.
export interface Enquiry {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  source: EnquirySource;
  vehicle_kind: VehicleKind;
  pickup_address: string | null;
  needs_pickup: boolean;
  status: EnquiryStatus;
  notes: string | null;
  converted_learner_id: string | null;
  created_at: string;
  updated_at: string;
}

// Shape of the data our form sends when creating a new enquiry.
export interface CreateEnquiryInput {
  full_name: string;
  phone: string;
  source: EnquirySource;
  vehicle_kind: VehicleKind;
  pickup_address: string;
  notes: string;
}

// Shape of a learner row returned after converting an enquiry.
export interface ConvertedLearner {
  id: string;
  user_id: string;
  pickup_address: string | null;
  needs_pickup: boolean;
}

// Response shape for POST /staff/enquiries/:id/convert.
export interface ConvertEnquiryResult {
  enquiry: Enquiry;
  learner: ConvertedLearner;
}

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

// ============================================================================
// Learners module types (matching database/schema.sql columns)
// ============================================================================

// Allowed enrollment status values from the `enrollment_status` enum.
export type EnrollmentStatus = "ACTIVE" | "COMPLETED" | "PAUSED" | "CANCELLED";

// Status filter options supported by GET /staff/learners?status=...
export type LearnerStatusFilter =
  | "ALL"
  | EnrollmentStatus
  | "NOT_ENROLLED"
  | "KYC_VERIFIED"
  | "KYC_PENDING";

export interface LearnerVehicleInfo {
  id: string;
  code: string;
  model_name: string;
  registration_no: string;
  vehicle_kind: VehicleKind;
}

export interface LearnerEnrollment {
  id: string;
  status: EnrollmentStatus;
  total_lessons: number;
  lessons_completed: number;
  lessons_remaining: number;
  extra_lessons_taken: number;
  start_date: string;
  completed_at: string | null;
  course: {
    id: string;
    name: string;
    code: string;
  } | null;
}

export interface LearnerInvoice {
  id: string;
  invoice_number: string;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  status: "UNPAID" | "PARTIAL" | "PAID";
  due_date: string | null;
}

export interface LearnerLicenceApplication {
  id: string;
  stage: string;
  ll_number: string | null;
  ll_issue_date: string | null;
  dl_eligible_date: string | null;
  ll_expiry_date: string | null;
  dl_test_date: string | null;
  dl_number: string | null;
  attempt_count: number;
}

// Shape of a learner returned by GET /staff/learners, GET /staff/learners/:id, and PATCH /staff/learners/:id.
export interface Learner {
  id: string;
  user_id: string;
  parent_user_id: string | null;
  full_name: string;
  email: string;
  phone: string;
  gender: "MALE" | "FEMALE" | "OTHER" | null;
  is_active: boolean;
  parent_name: string | null;
  parent_phone: string | null;
  parent_email: string | null;
  date_of_birth: string | null;
  address: string | null;
  pickup_address: string | null;
  needs_pickup: boolean;
  prefers_female_instructor: boolean;
  has_existing_ll: boolean;
  primary_vehicle_id: string | null;
  primary_vehicle: LearnerVehicleInfo | null;
  id_proof_url: string | null;
  address_proof_url: string | null;
  photo_url: string | null;
  digital_signature_url: string | null;
  enrollment_signed_at: string | null;
  kyc_verified: boolean;
  docs_uploaded_count: number;
  has_signature: boolean;
  course_name: string | null;
  enrollment_status: EnrollmentStatus | null;
  lessons_completed: number;
  lessons_remaining: number;
  total_lessons: number;
  total_paid: number;
  balance_due: number;
  licence_stage: string | null;
  enrollments: LearnerEnrollment[];
  invoices: LearnerInvoice[];
  licence_applications: LearnerLicenceApplication[];
  created_at: string;
  updated_at: string;
}

export interface LearnerFilters {
  search?: string;
  status?: LearnerStatusFilter | string;
}

// Editable columns from the `learners` table in database/schema.sql.
export interface UpdateLearnerInput {
  date_of_birth?: string | null;
  address?: string | null;
  pickup_address?: string | null;
  needs_pickup?: boolean;
  prefers_female_instructor?: boolean;
  has_existing_ll?: boolean;
  kyc_verified?: boolean;
}

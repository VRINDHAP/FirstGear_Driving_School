// Types for the Staff Portal (Vrindha).
// Field names match the exact column names in database/schema.sql.

// Summary counts shown on the Staff Dashboard.
export interface StaffDashboardSummary {
  total_enquiries_count: number;
  pending_enquiries_count: number;
  active_learners_count: number;
  upcoming_lessons_count: number;
  pending_kyc_count: number;
  pending_licences_count: number;
  expiring_licences_count: number;
  unpaid_invoices_count: number;
  pending_balance_total: number;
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

// Allowed gender values from the `gender_type` enum in schema.sql.
export type EnquiryGender = "MALE" | "FEMALE" | "OTHER";

// Shape of one row coming back from the `enquiries` table in Supabase.
export interface Enquiry {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  gender: EnquiryGender;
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
  email: string;
  gender: EnquiryGender;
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

// ============================================================================
// Admissions module types
// ============================================================================
export interface StaffCourseOption {
  id: string;
  code: string;
  name: string;
  vehicle_kind: VehicleKind;
  school_fee: number;
  govt_rto_fee: number;
  total_lessons: number;
  lesson_duration_mins: number;
  includes_licence_support: boolean;
}

export interface StaffLearnerOption {
  id: string;
  full_name: string;
  phone: string;
}

export interface AdmissionEnquiryItem {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  source: EnquirySource;
  vehicle_kind: VehicleKind;
  status: EnquiryStatus;
  needs_pickup: boolean;
  pickup_address: string | null;
  converted_learner_id: string | null;
  interested_course_id: string | null;
  created_at: string;
  interested_course: { id: string; name: string; code: string } | null;
}

export interface AdmissionEnrollmentItem {
  id: string;
  learner_id: string;
  course_id: string;
  status: EnrollmentStatus;
  total_lessons: number;
  lessons_completed: number;
  lessons_remaining: number;
  extra_lessons_taken: number;
  start_date: string;
  completed_at: string | null;
  created_at: string;
  learner: {
    id: string;
    kyc_verified: boolean;
    user: { id: string; full_name: string; phone: string; email: string } | null;
  } | null;
  course: {
    id: string;
    name: string;
    code: string;
    school_fee: number;
    govt_rto_fee: number;
    total_lessons: number;
  } | null;
}

export interface AdmissionsOverview {
  enquiries: AdmissionEnquiryItem[];
  enrollments: AdmissionEnrollmentItem[];
  learners: (StaffLearnerOption & {
    source?: string | null;
    interested_course_id?: string | null;
  })[];
  courses: StaffCourseOption[];
  pending_conversion_count?: number;
}

export interface CreateAdmissionInput {
  learner_id: string;
  course_id: string;
  start_date?: string;
  create_invoice?: boolean;
}

// ============================================================================
// Timetable module types
// ============================================================================
export type LessonKind =
  | "REGULAR"
  | "TRIAL"
  | "SIMULATOR"
  | "THEORY"
  | "EXTRA"
  | "REFRESHER"
  | "RTO_TEST";

export type LessonStatus =
  | "SCHEDULED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "LATE_CANCELLED"
  | "NO_SHOW";

export interface StaffLessonItem {
  id: string;
  enrollment_id: string | null;
  learner_id: string;
  instructor_id: string;
  vehicle_id: string;
  lesson_kind: LessonKind;
  status: LessonStatus;
  start_time: string;
  end_time: string;
  duration_mins: number;
  pickup_required: boolean;
  pickup_address: string | null;
  is_extra_lesson: boolean;
  extra_fee_charged: number;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  learner: {
    id: string;
    pickup_address: string | null;
    needs_pickup: boolean;
    user: { id: string; full_name: string; phone: string } | null;
  } | null;
  instructor: {
    id: string;
    shift: string;
    can_teach_car?: boolean;
    can_teach_scooter?: boolean;
    is_on_leave?: boolean;
    user: { id: string; full_name: string; phone: string; gender?: string } | null;
  } | null;
  vehicle: {
    id: string;
    code: string;
    model_name: string;
    registration_no: string;
    vehicle_kind: VehicleKind;
    status?: string;
  } | null;
  enrollment: {
    id: string;
    status: EnrollmentStatus;
    lessons_remaining: number;
    course: { name: string; code: string; vehicle_kind?: VehicleKind } | null;
  } | null;
}

export interface TimetableLearnerOption {
  id: string;
  full_name: string;
  phone: string;
  pickup_address: string;
  needs_pickup: boolean;
  active_enrollment_id: string | null;
  course_name: string | null;
  active_enrollments?: {
    id: string;
    course_name: string | null;
    vehicle_kind: VehicleKind | null;
  }[];
}

export interface TimetableInstructorOption {
  id: string;
  full_name: string;
  phone: string;
  gender?: string;
  shift: string;
  shift_label?: string;
  can_teach_car: boolean;
  can_teach_scooter: boolean;
  is_on_leave: boolean;
  leave_note?: string | null;
}

export interface TimetableVehicleOption {
  id: string;
  code: string;
  model_name: string;
  registration_no: string;
  vehicle_kind: VehicleKind;
  status: string;
}

export interface TimetableResponse {
  lessons: StaffLessonItem[];
  options: {
    learners: TimetableLearnerOption[];
    instructors: TimetableInstructorOption[];
    vehicles: TimetableVehicleOption[];
  };
}

export interface CreateLessonInput {
  learner_id: string;
  instructor_id: string;
  vehicle_id: string;
  start_time: string;
  duration_mins: number;
  lesson_kind: LessonKind;
  pickup_required: boolean;
  pickup_address?: string;
}

export interface UpdateLessonStatusInput {
  status?: LessonStatus;
  instructor_id?: string;
  vehicle_id?: string;
  start_time?: string;
  duration_mins?: number;
  cancellation_reason?: string;
}

// ============================================================================
// Licence Tracking module types
// ============================================================================
export type LicenceStage =
  | "DOCUMENTS_PENDING"
  | "DOCUMENTS_COLLECTED"
  | "LL_APPLIED"
  | "LL_TEST_SCHEDULED"
  | "LL_ISSUED"
  | "DL_ELIGIBLE"
  | "DL_TEST_BOOKED"
  | "DL_PASSED"
  | "DL_FAILED";

export interface StaffLicenceItem {
  id: string;
  learner_id: string;
  enrollment_id: string | null;
  stage: LicenceStage;
  rto_office: string;
  ll_application_no: string | null;
  ll_number: string | null;
  ll_issue_date: string | null;
  dl_eligible_date: string | null;
  ll_expiry_date: string | null;
  dl_test_date: string | null;
  test_vehicle_id: string | null;
  dl_number: string | null;
  attempt_count: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
  learner: {
    id: string;
    has_existing_ll: boolean;
    kyc_verified: boolean;
    user: { id: string; full_name: string; phone: string; email: string } | null;
  } | null;
  enrollment: {
    id: string;
    status: EnrollmentStatus;
    course: { name: string; code: string } | null;
  } | null;
  test_vehicle: {
    id: string;
    code: string;
    model_name: string;
    registration_no: string;
  } | null;
}

export interface LicenceTrackingResponse {
  licences: StaffLicenceItem[];
  vehicles: {
    id: string;
    code: string;
    model_name: string;
    registration_no: string;
    vehicle_kind: VehicleKind;
  }[];
}

export interface UpdateLicenceInput {
  stage?: LicenceStage;
  rto_office?: string;
  ll_application_no?: string | null;
  ll_number?: string | null;
  ll_issue_date?: string | null;
  dl_test_date?: string | null;
  test_vehicle_id?: string | null;
  dl_number?: string | null;
  attempt_count?: number;
  notes?: string | null;
}

// ============================================================================
// Payments module types
// ============================================================================
export type InvoiceStatus = "UNPAID" | "PARTIAL" | "PAID";
export type PaymentMethod = "CASH" | "CARD" | "UPI";

export interface StaffPaymentReceipt {
  id: string;
  invoice_id: string;
  amount: number;
  method: PaymentMethod;
  reference_no: string | null;
  received_by_user_id: string | null;
  paid_at: string;
  invoice_number?: string;
  learner_name?: string;
  learner_phone?: string;
}

export interface StaffInvoiceItem {
  id: string;
  invoice_number: string;
  learner_id: string;
  enrollment_id: string | null;
  school_fee: number;
  cgst_amount: number;
  sgst_amount: number;
  govt_rto_fee: number;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  status: InvoiceStatus;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  learner: {
    id: string;
    user: { id: string; full_name: string; phone: string; email: string } | null;
  } | null;
  enrollment: {
    id: string;
    status: EnrollmentStatus;
    course: { name: string; code: string } | null;
  } | null;
  payments: StaffPaymentReceipt[];
}

export interface PaymentsOverview {
  invoices: StaffInvoiceItem[];
  payments: StaffPaymentReceipt[];
  learners: StaffLearnerOption[];
}

export interface RecordPaymentInput {
  invoice_id: string;
  amount: number;
  method: PaymentMethod;
  reference_no?: string;
}

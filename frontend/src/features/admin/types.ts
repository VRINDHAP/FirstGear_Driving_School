export type DashboardPeriod = "today" | "week" | "month";

export interface UrgentBreakdownAlert {
  id: string;
  code: string;
  registration_no: string;
  model_name: string;
  vehicle_kind: "CAR" | "SCOOTER";
  updated_at: string;
}

export interface ExpiringLicenceAlert {
  id: string;
  learner_id: string;
  learner_name: string;
  learner_phone: string | null;
  ll_number: string | null;
  stage: string;
  ll_expiry_date: string;
  days_remaining: number;
}

export interface AdminDashboardSummary {
  period: DashboardPeriod;
  period_start: string;
  total_revenue_inr: number;
  outstanding_dues_inr: number;
  active_learners: number;
  total_vehicles: number;
  cars_count: number;
  scooters_count: number;
  available_vehicles: number;
  in_lesson_vehicles: number;
  maintenance_vehicles: number;
  breakdown_vehicles: number;
  urgent_breakdowns: UrgentBreakdownAlert[];
  expiring_licences_count: number;
  expiring_licences: ExpiringLicenceAlert[];
}

export type KycFilter = "all" | "verified" | "pending";

export interface AdminLearnerSummary {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  parent_name: string | null;
  course_name: string;
  lessons_completed: number;
  total_lessons: number;
  enrollment_status: string | null;
  kyc_verified: boolean;
  docs_uploaded_count: number;
  has_signature: boolean;
  total_paid_inr: number;
  balance_due_inr: number;
  created_at: string;
}

export interface AdminLearnerEnrollment {
  id: string;
  status: string;
  total_lessons: number;
  lessons_completed: number;
  lessons_remaining: number;
  extra_lessons_taken: number;
  start_date: string;
  course: { name: string; code: string } | null;
}

export interface AdminLearnerInvoice {
  id: string;
  invoice_number: string;
  school_fee: number;
  cgst_amount: number;
  sgst_amount: number;
  govt_rto_fee: number;
  total_amount: number;
  amount_paid: number;
  balance_due: number;
  status: "UNPAID" | "PARTIAL" | "PAID";
  due_date: string | null;
  created_at: string;
}

export interface AdminLearnerLicence {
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

export interface AdminLearnerDetail {
  id: string;
  user_id: string;
  date_of_birth: string | null;
  address: string | null;
  pickup_address: string | null;
  needs_pickup: boolean;
  prefers_female_instructor: boolean;
  has_existing_ll: boolean;
  id_proof_url: string | null;
  address_proof_url: string | null;
  photo_url: string | null;
  digital_signature_url: string | null;
  enrollment_signed_at: string | null;
  kyc_verified: boolean;
  created_at: string;
  user: {
    id: string;
    full_name: string;
    email: string;
    phone: string;
    gender: string;
  } | null;
  parent: {
    id: string;
    full_name: string;
    email: string;
    phone: string;
  } | null;
  primary_vehicle: {
    id: string;
    code: string;
    model_name: string;
    registration_no: string;
  } | null;
  enrollments: AdminLearnerEnrollment[];
  invoices: AdminLearnerInvoice[];
  licence_applications: AdminLearnerLicence[];
}

export interface VerifyKycResponse {
  id: string;
  user_id: string;
  kyc_verified: boolean;
  updated_at: string;
}
